import SwiftUI

/// Scan Express : la caméra lit le QR du client (Apple Wallet ou espace client), le serveur identifie
/// la carte, l'employé choisit l'opération et valide. Le QR seul ne modifie jamais un solde.
struct ScanView: View {
    var isActive: Bool
    @Environment(Session.self) private var session
    @State private var card: ScanCard?
    @State private var resolving = false
    @State private var error: String?
    @State private var success: ApplyResult?
    @State private var manual = false
    @State private var scannerID = UUID()

    var body: some View {
        ZStack {
            Color.ink.ignoresSafeArea()
            if isActive && QRScannerView.isAvailable && card == nil && success == nil && !manual {
                QRScannerView { code in
                    guard code.hasPrefix("ILV1.") else {
                        error = "Ce QR code n'est pas une carte Illusive."
                        return false
                    }
                    Task { await resolve(code) }
                    return true
                }
                .id(scannerID)
                .ignoresSafeArea()
            } else if !QRScannerView.isAvailable {
                VStack(spacing: 10) {
                    Image(systemName: "camera.fill").font(.largeTitle)
                    Text("Caméra indisponible sur cet appareil.").font(.subheadline)
                }
                .foregroundStyle(Color.cream.opacity(0.7))
            }

            overlay

            if let success {
                SuccessOverlay(result: success) {
                    self.success = nil
                    error = nil
                    scannerID = UUID()
                }
                .transition(.opacity.combined(with: .scale(scale: 0.9)))
            }
        }
        .animation(.spring(response: 0.4, dampingFraction: 0.85), value: success)
        .sheet(item: $card) { c in
            ScanConfirmSheet(card: c) { result in
                card = nil
                Haptics.success()
                success = result
                session.syncWidget()
            }
            .environment(\.colorScheme, .light)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
            .presentationCornerRadius(28)
        }
        .onChange(of: card) { _, new in if new == nil && success == nil { scannerID = UUID() } }
        .sheet(isPresented: $manual) {
            ManualCodeSheet { code in
                manual = false
                Task { await resolve(code) }
            }
            .environment(\.colorScheme, .light)
            .presentationDetents([.height(320)])
        }
    }

    private var overlay: some View {
        VStack(spacing: 0) {
            VStack(spacing: 6) {
                Text("Scanner une carte").font(.display(28)).foregroundStyle(Color.cream)
                Text(session.business?.establishment.name ?? "")
                    .font(.subheadline).foregroundStyle(Color.cream.opacity(0.75))
            }
            .padding(.top, 24)
            Spacer()
            ZStack {
                Viewfinder()
                    .stroke(Color.cream, style: StrokeStyle(lineWidth: 5, lineCap: .round))
                    .frame(width: 250, height: 250)
                if resolving { ProgressView().tint(Color.cream).controlSize(.large) }
            }
            Spacer()
            VStack(spacing: 12) {
                if let error {
                    Label(error, systemImage: "exclamationmark.triangle.fill")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.cream)
                        .padding(.horizontal, 14).padding(.vertical, 10)
                        .background(Color.redDeep, in: .capsule)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                } else {
                    Text("Visez le QR code affiché sur la carte du client.")
                        .font(.subheadline)
                        .foregroundStyle(Color.cream.opacity(0.8))
                }
                Button { manual = true } label: {
                    Label("Saisir le code à la main", systemImage: "keyboard")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.cream)
                        .padding(.horizontal, 16).padding(.vertical, 11)
                        .background(.ultraThinMaterial, in: .capsule)
                }
            }
            .padding(.bottom, 28)
            .animation(.snappy, value: error)
        }
        .padding(.horizontal, 20)
    }

    private func resolve(_ raw: String) async {
        var code = raw.trimmed
        if !code.hasPrefix("ILV1.") { code = "ILV1." + code }
        resolving = true
        defer { resolving = false }
        struct R: Decodable { var card: ScanCard }
        do {
            let r: R = try await session.call { try await $0.send("POST", "business/scan/resolve", body: ["code": code]) }
            error = nil
            Haptics.tap()
            card = r.card
        } catch {
            Haptics.warning()
            self.error = error.localizedDescription
            try? await Task.sleep(for: .seconds(1.5))
            scannerID = UUID()
        }
    }
}

extension ScanCard: Identifiable { var id: String { intentId } }

/// Étape 2 : le client est identifié, l'employé choisit l'opération puis valide.
private struct ScanConfirmSheet: View {
    var card: ScanCard
    var onDone: (ApplyResult) -> Void
    @Environment(Session.self) private var session
    @State private var stamps = 1
    @State private var euros = ""
    @State private var redeem = false
    @State private var busy = false
    @State private var error: String?
    @State private var key = UUID().uuidString
    @FocusState private var amountFocused: Bool

    private var isStamps: Bool { card.kind == "stamps" }
    private var amount: Double { Double(euros.replacingOccurrences(of: ",", with: ".")) ?? 0 }
    private var pointsPreview: Int { Int((amount * (card.pointsPerEuro ?? 0)).rounded(.down)) }
    private var hasOperation: Bool { redeem || (isStamps ? stamps > 0 : pointsPreview > 0) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(card.programName.uppercased())
                        .font(.caption.weight(.bold)).tracking(1.2).foregroundStyle(Color.brandRed)
                    Text(card.customerName).font(.display(32)).foregroundStyle(Color.ink)
                }

                progress

                if card.rewardReady {
                    Toggle(isOn: $redeem.animation(.snappy)) {
                        Label("Remettre « \(card.rewardLabel) »", systemImage: "gift.fill")
                            .font(.subheadline.weight(.semibold))
                    }
                    .tint(Color.brandRed)
                    .padding(14)
                    .background(Color.redTint, in: .rect(cornerRadius: 14))
                }

                if isStamps {
                    HStack {
                        Text("Tampons à ajouter").font(.headline).foregroundStyle(Color.ink)
                        Spacer()
                        StepperPill(value: $stamps, range: 0...10)
                    }
                } else {
                    FormField(label: "Montant de l'achat (€)") {
                        TextField("0,00", text: $euros)
                            .keyboardType(.decimalPad)
                            .focused($amountFocused)
                    }
                    if pointsPreview > 0 {
                        Text("+\(pointsPreview) point\(pointsPreview > 1 ? "s" : "")")
                            .font(.subheadline.weight(.semibold)).foregroundStyle(Color.brandRed)
                    }
                }

                ErrorText(message: error)

                Button {
                    Task { await apply() }
                } label: {
                    if busy { ProgressView().tint(Color.cream) } else { Text("Valider le passage") }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(busy || !hasOperation)
            }
            .padding(24)
        }
        .background(Color.cream)
        .onAppear { if !isStamps { amountFocused = true } }
    }

    private var progress: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                Text("\(card.balance)").font(.display(40)).monospacedDigit()
                Text("/ \(card.required) \(isStamps ? "tampons" : "points")").font(.headline).foregroundStyle(Color.inkMuted)
                Spacer()
                if card.rewardReady {
                    Text("Récompense atteinte").font(.caption.weight(.bold)).foregroundStyle(Color.cream)
                        .padding(.horizontal, 10).padding(.vertical, 5).background(Color.brandRed, in: .capsule)
                }
            }
            .foregroundStyle(Color.ink)
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color.panelSunk)
                    Capsule().fill(Color.brandRed)
                        .frame(width: geo.size.width * min(1, CGFloat(card.balance) / CGFloat(max(card.required, 1))))
                }
            }
            .frame(height: 10)
            Text("Récompense : \(card.rewardLabel)").font(.footnote).foregroundStyle(Color.inkMuted)
        }
        .padding(16)
        .background(Color.panel, in: .rect(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Color.rule, lineWidth: 1))
        .accessibilityElement(children: .combine)
    }

    private func apply() async {
        busy = true
        defer { busy = false }
        do {
            let result: ApplyResult = try await session.call {
                try await $0.send("POST", "business/scan/apply", body: [
                    "intentId": card.intentId, "idempotencyKey": key, "redeem": redeem,
                    "addStamps": isStamps ? stamps : 0, "euros": isStamps ? 0 : amount,
                ])
            }
            onDone(result)
        } catch {
            Haptics.warning()
            self.error = error.localizedDescription
        }
    }
}

private struct StepperPill: View {
    @Binding var value: Int
    var range: ClosedRange<Int>

    var body: some View {
        HStack(spacing: 0) {
            button("minus", enabled: value > range.lowerBound) { value -= 1 }
            Text("\(value)")
                .font(.display(26)).monospacedDigit()
                .frame(minWidth: 44)
                .contentTransition(.numericText())
                .foregroundStyle(Color.ink)
            button("plus", enabled: value < range.upperBound) { value += 1 }
        }
        .padding(4)
        .background(Color.panel, in: .capsule)
        .overlay(Capsule().strokeBorder(Color.rule, lineWidth: 1))
        .animation(.snappy, value: value)
        .sensoryFeedback(.selection, trigger: value)
        .accessibilityElement()
        .accessibilityLabel("Tampons à ajouter")
        .accessibilityValue("\(value)")
        .accessibilityAdjustableAction { dir in
            if dir == .increment, value < range.upperBound { value += 1 }
            if dir == .decrement, value > range.lowerBound { value -= 1 }
        }
    }

    private func button(_ symbol: String, enabled: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.headline.weight(.bold))
                .frame(width: 44, height: 44)
                .foregroundStyle(enabled ? Color.cream : Color.inkMuted)
                .background(enabled ? Color.brandRed : Color.panelSunk, in: .circle)
        }
        .disabled(!enabled)
    }
}

private struct SuccessOverlay: View {
    var result: ApplyResult
    var onNext: () -> Void
    @Environment(Session.self) private var session
    @State private var pop = false
    @State private var deadline = Date.distantPast
    @State private var confirmUndo = false
    @State private var undoing = false
    @State private var undone: Int?
    @State private var error: String?

    var body: some View {
        ZStack {
            (undone == nil ? Color.brandRed : Color.ink).ignoresSafeArea()
            VStack(spacing: 18) {
                Image(systemName: undone == nil ? "checkmark" : "arrow.uturn.backward")
                    .font(.system(size: 46, weight: .heavy))
                    .foregroundStyle(undone == nil ? Color.brandRed : Color.ink)
                    .frame(width: 104, height: 104)
                    .background(Color.cream, in: .circle)
                    .scaleEffect(pop ? 1 : 0.3)
                    .contentTransition(.symbolEffect(.replace))
                if let undone {
                    Text("Passage annulé").font(.display(44)).foregroundStyle(Color.cream)
                    Text("Le solde est revenu à \(undone) \(unit(undone)). La carte du client se met à jour.")
                        .font(.headline).foregroundStyle(Color.cream.opacity(0.9)).multilineTextAlignment(.center)
                } else {
                    Text("C'est validé").font(.display(44)).foregroundStyle(Color.cream)
                    Text(result.summary).font(.headline).foregroundStyle(Color.cream.opacity(0.9)).multilineTextAlignment(.center)
                    Text("Solde : \(result.balance) / \(result.required) \(unit(result.balance))")
                        .font(.subheadline).foregroundStyle(Color.cream.opacity(0.75))
                }
                Button("Scanner le client suivant", action: onNext)
                    .buttonStyle(PrimaryButtonStyle(tint: .cream, label: undone == nil ? .brandRed : .ink, pressed: .redTint))
                    .padding(.top, 20)
                if undone == nil { undoButton }
                if let error {
                    Text(error).font(.footnote.weight(.semibold)).foregroundStyle(Color.cream)
                        .multilineTextAlignment(.center)
                }
            }
            .padding(28)
        }
        .onAppear {
            deadline = Date().addingTimeInterval(TimeInterval(result.undoSeconds ?? 0))
            withAnimation(.spring(response: 0.45, dampingFraction: 0.55)) { pop = true }
        }
        .alert("Annuler ce passage ?", isPresented: $confirmUndo) {
            Button("Garder", role: .cancel) {}
            Button("Annuler le passage", role: .destructive) { Task { await undo() } }
        } message: {
            Text("Le solde du client revient à sa valeur d'avant et l'opération disparaît de l'historique.")
        }
    }

    /// Visible pendant 2 minutes après la validation, avec le temps restant.
    @ViewBuilder private var undoButton: some View {
        if result.intentId != nil {
            TimelineView(.periodic(from: .now, by: 1)) { context in
                let left = Int(deadline.timeIntervalSince(context.date).rounded(.up))
                if left > 0 {
                    Button { confirmUndo = true } label: {
                        HStack(spacing: 6) {
                            if undoing { ProgressView().tint(Color.cream) } else { Image(systemName: "arrow.uturn.backward") }
                            Text("Annuler ce passage")
                            Text(String(format: "%d:%02d", left / 60, left % 60)).monospacedDigit().opacity(0.7)
                        }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.cream)
                        .padding(.horizontal, 16).padding(.vertical, 11)
                    }
                    .disabled(undoing)
                    .accessibilityLabel("Annuler ce passage, encore \(left) secondes")
                }
            }
        }
    }

    private func unit(_ n: Int) -> String {
        result.kind == "stamps" ? (n > 1 ? "tampons" : "tampon") : (n > 1 ? "points" : "point")
    }

    private func undo() async {
        guard let id = result.intentId else { return }
        undoing = true
        defer { undoing = false }
        struct R: Decodable { var balance: Int }
        do {
            let r: R = try await session.call { try await $0.send("POST", "business/scan/undo", body: ["intentId": id]) }
            Haptics.success()
            error = nil
            withAnimation(.snappy) { undone = r.balance }
            session.syncWidget()
        } catch {
            Haptics.warning()
            self.error = error.localizedDescription
        }
    }
}

private struct ManualCodeSheet: View {
    var onSubmit: (String) -> Void
    @State private var code = ""
    @FocusState private var focused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Code de la carte").font(.display(28)).foregroundStyle(Color.ink)
            Text("Le client l'affiche sous son QR code (« Code manuel »).")
                .font(.subheadline).foregroundStyle(Color.inkMuted)
            FormField(label: "Code") {
                TextField("", text: $code)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .font(.body.monospaced())
                    .focused($focused)
                    .submitLabel(.go)
                    .onSubmit { if !code.trimmed.isEmpty { onSubmit(code) } }
            }
            Button("Rechercher la carte") { onSubmit(code) }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(code.trimmed.isEmpty)
        }
        .padding(24)
        .frame(maxHeight: .infinity, alignment: .top)
        .background(Color.cream)
        .onAppear { focused = true }
    }
}
