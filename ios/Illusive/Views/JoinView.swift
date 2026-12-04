import SwiftUI

/// Ajout d'une carte : scan de l'affiche du commerce (ou saisie du code), puis choix de la carte.
struct JoinView: View {
    var initialCode: String?
    var onJoined: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var code: String?
    @State private var manual = ""
    @State private var scanError: String?

    var body: some View {
        NavigationStack {
            Group {
                if let code {
                    JoinProgramsView(code: code, onJoined: onJoined)
                } else {
                    scanner
                }
            }
            .background(Color.cream)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { dismiss() } } }
        }
        .onAppear { if code == nil { code = initialCode } }
    }

    private var scanner: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Ajouter une carte").font(.display(30)).foregroundStyle(Color.ink)
                Text("Scannez l'affiche « Votre carte de fidélité » du commerce.")
                    .foregroundStyle(Color.inkMuted)
                if QRScannerView.isAvailable {
                    QRScannerView { value in
                        guard let c = Session.joinCode(from: value) else {
                            scanError = "Ce QR code n'est pas une affiche Illusive."
                            return false
                        }
                        scanError = nil
                        withAnimation { code = c }
                        return true
                    }
                    .frame(height: 320)
                    .clipShape(.rect(cornerRadius: 16))
                    .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Color.brandRed, lineWidth: 3))
                    .accessibilityLabel("Caméra : visez le QR code de l'affiche")
                }
                ErrorText(message: scanError)
                FormField(label: "Ou saisissez le code inscrit sous le QR") {
                    TextField("Ex. BFP5TKRK", text: $manual)
                        .textInputAutocapitalization(.characters)
                        .autocorrectionDisabled()
                        .submitLabel(.go)
                        .onSubmit(useManual)
                }
                Button("Continuer", action: useManual)
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(manual.trimmingCharacters(in: .whitespaces).isEmpty)
            }
            .padding(20)
        }
    }

    private func useManual() {
        if let c = Session.joinCode(from: manual) {
            scanError = nil
            withAnimation { code = c }
        } else {
            scanError = "Ce code n'est pas valide. Il compte de 6 à 12 lettres et chiffres."
        }
    }
}

struct JoinProgramsView: View {
    var code: String
    var onJoined: (String) -> Void
    @Environment(Session.self) private var session
    @State private var info: JoinInfo?
    @State private var error: String?
    @State private var busyId: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if let info {
                    Text(info.establishment.name).font(.display(30)).foregroundStyle(Color.ink)
                    Text(info.programs.isEmpty
                         ? "Ce commerce n'a pas encore de carte de fidélité disponible."
                         : "Ajoutez la carte à votre portefeuille, puis présentez-la à chaque passage.")
                        .foregroundStyle(Color.inkMuted)
                    ErrorText(message: error)
                    ForEach(info.programs) { p in
                        VStack(alignment: .leading, spacing: 10) {
                            CardFaceView(kind: p.kind, name: p.name, rewardLabel: p.rewardLabel, required: p.required,
                                         balance: 0, design: p.design, establishmentName: info.establishment.name)
                            if !p.description.isEmpty { Text(p.description).foregroundStyle(Color.inkMuted) }
                            if let membershipId = p.membershipId {
                                Button("Déjà dans mon portefeuille") { onJoined(membershipId) }
                                    .buttonStyle(SecondaryButtonStyle())
                            } else {
                                Button {
                                    Task { await join(p) }
                                } label: {
                                    if busyId == p.id { ProgressView().tint(Color.cream) } else { Text("Ajouter à mon portefeuille") }
                                }
                                .buttonStyle(PrimaryButtonStyle())
                                .disabled(busyId != nil)
                            }
                        }
                    }
                    if let user = session.user {
                        Text("Connecté en tant que \(user.firstName) \(user.lastName). Le commerce verra votre nom et votre e-mail.")
                            .font(.footnote).foregroundStyle(Color.inkMuted)
                    }
                } else if let error {
                    ErrorText(message: error)
                } else {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 60)
                }
            }
            .padding(20)
        }
        .task {
            do { info = try await session.call { try await $0.get("join/\(code)") } } catch { self.error = error.localizedDescription }
        }
    }

    private func join(_ p: JoinProgram) async {
        struct R: Decodable { var membershipId: String }
        busyId = p.id
        defer { busyId = nil }
        do {
            let r: R = try await session.call { try await $0.send("POST", "join/\(code)", body: ["programId": p.id]) }
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            onJoined(r.membershipId)
        } catch {
            self.error = error.localizedDescription
        }
    }
}
