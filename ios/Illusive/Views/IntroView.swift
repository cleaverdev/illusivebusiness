import SwiftUI

/// Intro d'accueil, avant toute connexion : quatre scènes animées qui montrent le produit, puis l'entrée.
struct IntroView: View {
    var onStart: () -> Void
    var onLogin: () -> Void

    @State private var page = 0
    private let count = 4

    private var onRed: Bool { page == 0 }
    private var fg: Color { onRed ? .cream : .ink }

    var body: some View {
        ZStack {
            (onRed ? Color.brandRed : Color.cream)
                .ignoresSafeArea()
                .animation(.easeInOut(duration: 0.45), value: page)

            TabView(selection: $page) {
                BrandScene(active: page == 0).tag(0)
                IntroPage(
                    title: "Votre carte,\ndans leur Wallet.",
                    text: "Vos clients scannent votre affiche et ajoutent la carte à Apple Wallet. Aucune app à installer de leur côté.",
                    active: page == 1
                ) { CardScene(active: page == 1) }
                .tag(1)
                IntroPage(
                    title: "Un scan\nau comptoir.",
                    text: "Visez la carte du client avec cet iPhone, choisissez les tampons, validez. Chaque passage est vérifié par le serveur.",
                    active: page == 2
                ) { ScanScene(active: page == 2) }
                .tag(2)
                IntroPage(
                    title: "Voyez qui\nrevient.",
                    text: "Passages, clients fidèles, récompenses remises : votre commerce au jour le jour, dans votre poche.",
                    active: page == 3,
                    bottom: 220
                ) { StatsScene(active: page == 3) }
                .tag(3)
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .ignoresSafeArea(edges: .top)

            VStack(spacing: 0) {
                HStack {
                    Spacer()
                    if page < count - 1 {
                        Button("Passer") { withAnimation(.snappy) { page = count - 1 } }
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(fg.opacity(0.75))
                            .padding(.horizontal, 20)
                            .frame(minHeight: 44)
                    }
                }
                .frame(height: 44)
                Spacer()
                controls
            }
        }
        .sensoryFeedback(.selection, trigger: page)
        // Barre d'état claire sur le rouge, foncée sur le crème.
        .preferredColorScheme(onRed ? .dark : .light)
    }

    private var controls: some View {
        VStack(spacing: 18) {
            HStack(spacing: 6) {
                ForEach(0..<count, id: \.self) { i in
                    Capsule()
                        .fill(fg.opacity(i == page ? 1 : 0.25))
                        .frame(width: i == page ? 22 : 7, height: 7)
                }
            }
            .animation(.spring(response: 0.35, dampingFraction: 0.8), value: page)
            .accessibilityElement()
            .accessibilityLabel("Page \(page + 1) sur \(count)")

            if page < count - 1 {
                Button(page == 0 ? "Découvrir" : "Continuer") { withAnimation(.snappy) { page += 1 } }
                    .buttonStyle(PrimaryButtonStyle(tint: onRed ? .cream : .brandRed, label: onRed ? .brandRed : .cream, pressed: onRed ? .redTint : .redDeep))
            } else {
                VStack(spacing: 12) {
                    Button("Créer mon commerce", action: onStart)
                        .buttonStyle(PrimaryButtonStyle())
                    Button("J'ai déjà un compte", action: onLogin)
                        .buttonStyle(SecondaryButtonStyle())
                }
                .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .padding(.horizontal, 24)
        .padding(.bottom, 12)
        .animation(.spring(response: 0.4, dampingFraction: 0.85), value: page == count - 1)
    }
}

/// Mise en page commune : scène en haut, titre et texte en bas, au-dessus des boutons.
private struct IntroPage<Stage: View>: View {
    var title: String
    var text: String
    var active: Bool
    /// Place laissée aux boutons du bas (deux boutons sur la dernière page).
    var bottom: CGFloat = 150
    @ViewBuilder var stage: Stage

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            stage
                .frame(maxWidth: .infinity)
                .frame(maxHeight: .infinity)
                .padding(.top, 64)
            VStack(alignment: .leading, spacing: 12) {
                Text(title)
                    .font(.display(40))
                    .foregroundStyle(Color.ink)
                    .lineSpacing(-4)
                    .fixedSize(horizontal: false, vertical: true)
                Text(text)
                    .font(.body)
                    .foregroundStyle(Color.inkMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.horizontal, 28)
            .offset(y: active ? 0 : 18)
            .opacity(active ? 1 : 0)
            .animation(.spring(response: 0.6, dampingFraction: 0.85).delay(0.08), value: active)
            .padding(.bottom, bottom)
        }
    }
}

// ——— Scène 1 : la marque ———

private struct BrandScene: View {
    var active: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Spacer()
            ZStack {
                ForEach(0..<3, id: \.self) { i in
                    Circle()
                        .strokeBorder(Color.cream.opacity(0.10 - Double(i) * 0.025), lineWidth: 1.5)
                        .frame(width: 230 + CGFloat(i) * 110)
                        .scaleEffect(shown && !reduceMotion ? 1 : 0.85)
                        .animation(.easeOut(duration: 1.4).delay(Double(i) * 0.12), value: shown)
                }
                Image("Emblem")
                    .renderingMode(.template)
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(Color.cream)
                    .frame(width: 150, height: 150)
                    .scaleEffect(shown ? 1 : 0.6)
                    .opacity(shown ? 1 : 0)
                    .animation(.spring(response: 0.7, dampingFraction: 0.65), value: shown)
                    .accessibilityHidden(true)
            }
            .frame(maxWidth: .infinity)
            Spacer()
            VStack(alignment: .leading, spacing: 14) {
                Image("Wordmark")
                    .renderingMode(.template)
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(Color.cream)
                    .frame(height: 30)
                    .accessibilityLabel("Illusive")
                VStack(alignment: .leading, spacing: -6) {
                    line("La fidélité,", index: 0)
                    line("sans carton.", index: 1)
                }
                Text("L'app des commerçants pour tamponner, suivre et faire revenir leurs clients.")
                    .font(.body)
                    .foregroundStyle(Color.cream.opacity(0.85))
                    .fixedSize(horizontal: false, vertical: true)
                    .opacity(shown ? 1 : 0)
                    .animation(.easeOut(duration: 0.6).delay(0.55), value: shown)
            }
            .padding(.horizontal, 28)
            .padding(.bottom, 150)
        }
        .onAppear { shown = true }
    }

    private func line(_ text: String, index: Int) -> some View {
        Text(text)
            .font(.display(52))
            .foregroundStyle(Color.cream)
            .offset(y: shown ? 0 : 30)
            .opacity(shown ? 1 : 0)
            .animation(.spring(response: 0.7, dampingFraction: 0.8).delay(0.2 + Double(index) * 0.12), value: shown)
    }
}

// ——— Scène 2 : la carte qui se remplit ———

private struct CardScene: View {
    var active: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var stamps = 3

    var body: some View {
        ZStack {
            // Cartes de fond, pour la profondeur.
            RoundedRectangle(cornerRadius: 22)
                .fill(Color.ink)
                .frame(width: 270, height: 170)
                .rotationEffect(.degrees(-9))
                .offset(x: -22, y: -34)
                .opacity(0.9)
            RoundedRectangle(cornerRadius: 22)
                .fill(Color.redTint)
                .frame(width: 270, height: 170)
                .rotationEffect(.degrees(6))
                .offset(x: 26, y: -18)
            sampleCard
                .rotationEffect(.degrees(active ? -2 : 4))
                .scaleEffect(active ? 1 : 0.9)
                .animation(.spring(response: 0.8, dampingFraction: 0.7), value: active)
        }
        .accessibilityElement()
        .accessibilityLabel("Exemple de carte de fidélité à tampons qui se remplit")
        .task(id: active) {
            guard active else { stamps = 3; return }
            if reduceMotion { stamps = 7; return }
            while !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(700))
                withAnimation(.spring(response: 0.35, dampingFraction: 0.55)) { stamps = stamps >= 10 ? 3 : stamps + 1 }
            }
        }
    }

    private var sampleCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Votre commerce").font(.headline.weight(.heavy)).foregroundStyle(Color.cream)
                Spacer()
                Text("EXEMPLE").font(.caption2.weight(.bold)).tracking(1).foregroundStyle(Color.redTint)
            }
            Text("Carte café").font(.display(26)).foregroundStyle(Color.cream)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 7), count: 5), spacing: 7) {
                ForEach(0..<10, id: \.self) { i in
                    Circle()
                        .fill(i < stamps ? Color.cream : .clear)
                        .overlay(Circle().strokeBorder(Color.cream, lineWidth: 2))
                        .opacity(i < stamps ? 1 : 0.5)
                        .scaleEffect(i == stamps - 1 ? 1.12 : 1)
                        .aspectRatio(1, contentMode: .fit)
                }
            }
            HStack {
                Text("Récompense").font(.caption.weight(.semibold)).foregroundStyle(Color.redTint)
                Spacer()
                Text(stamps >= 10 ? "Un café offert !" : "\(stamps) / 10")
                    .font(.subheadline.weight(.bold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cream)
                    .contentTransition(.numericText())
            }
        }
        .padding(18)
        .frame(width: 290)
        .background(Color.brandRed, in: .rect(cornerRadius: 22))
        .shadow(color: Color.ink.opacity(0.25), radius: 24, y: 14)
    }
}

// ——— Scène 3 : le scan ———

private struct ScanScene: View {
    var active: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var sweep = false
    @State private var validated = false
    private static let qr = QRCode.image("ILV1.exemple-illusive-intro")

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 40)
                .fill(Color.ink)
                .frame(width: 214, height: 380)
                .overlay(alignment: .top) { Capsule().fill(.black).frame(width: 64, height: 18).padding(.top, 14) }
                .shadow(color: Color.ink.opacity(0.3), radius: 24, y: 14)
                .rotationEffect(.degrees(active ? 0 : -6))
                .animation(.spring(response: 0.8, dampingFraction: 0.7), value: active)
            ZStack {
                RoundedRectangle(cornerRadius: 14).fill(.white).frame(width: 150, height: 150)
                if let qr = Self.qr {
                    Image(uiImage: qr).interpolation(.none).resizable().frame(width: 128, height: 128)
                }
                Rectangle()
                    .fill(LinearGradient(colors: [Color.brandRed.opacity(0), Color.brandRed.opacity(0.9), Color.brandRed.opacity(0)], startPoint: .leading, endPoint: .trailing))
                    .frame(width: 170, height: 3)
                    .offset(y: sweep ? 80 : -80)
                    .opacity(validated ? 0 : 1)
            }
            .overlay(Viewfinder().stroke(Color.cream, style: StrokeStyle(lineWidth: 4, lineCap: .round)).frame(width: 186, height: 186))
            .blur(radius: validated ? 3 : 0)

            if validated {
                VStack(spacing: 8) {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.system(size: 54, weight: .bold))
                        .foregroundStyle(Color.cream, Color.brandRed)
                    Text("+1 tampon")
                        .font(.display(24))
                        .foregroundStyle(Color.cream)
                }
                .padding(.horizontal, 26)
                .padding(.vertical, 18)
                .background(Color.brandRed, in: .rect(cornerRadius: 20))
                .transition(.scale(scale: 0.6).combined(with: .opacity))
            }
        }
        .accessibilityElement()
        .accessibilityLabel("Un iPhone scanne le QR code d'un client, puis affiche plus un tampon")
        .task(id: active) {
            sweep = false
            validated = false
            guard active else { return }
            if reduceMotion { validated = true; return }
            while !Task.isCancelled {
                withAnimation(.easeInOut(duration: 1.1).repeatCount(2, autoreverses: true)) { sweep = true }
                try? await Task.sleep(for: .milliseconds(2300))
                withAnimation(.spring(response: 0.4, dampingFraction: 0.6)) { validated = true }
                try? await Task.sleep(for: .milliseconds(1800))
                withAnimation(.easeOut(duration: 0.3)) { validated = false }
                sweep = false
                try? await Task.sleep(for: .milliseconds(500))
            }
        }
        .sensoryFeedback(.success, trigger: validated) { _, new in new }
    }
}

/// Coins de visée, comme dans l'écran de scan.
struct Viewfinder: Shape {
    func path(in r: CGRect) -> Path {
        let l: CGFloat = 26
        var p = Path()
        for (x, y, dx, dy) in [(r.minX, r.minY, 1.0, 1.0), (r.maxX, r.minY, -1.0, 1.0), (r.minX, r.maxY, 1.0, -1.0), (r.maxX, r.maxY, -1.0, -1.0)] {
            p.move(to: CGPoint(x: x, y: y + l * dy))
            p.addLine(to: CGPoint(x: x, y: y))
            p.addLine(to: CGPoint(x: x + l * dx, y: y))
        }
        return p
    }
}

// ——— Scène 4 : le suivi ———

private struct StatsScene: View {
    var active: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var grown = false
    /// Hauteurs d'illustration, sans valeur : ce ne sont pas des chiffres réels.
    private let heights: [CGFloat] = [0.35, 0.5, 0.42, 0.68, 0.58, 0.85, 1.0]
    private let days = ["L", "M", "M", "J", "V", "S", "D"]

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text("Passages").font(.headline).foregroundStyle(Color.ink)
                Spacer()
                Text("EXEMPLE").font(.caption2.weight(.bold)).tracking(1).foregroundStyle(Color.inkMuted)
            }
            HStack(alignment: .bottom, spacing: 10) {
                ForEach(heights.indices, id: \.self) { i in
                    VStack(spacing: 6) {
                        RoundedRectangle(cornerRadius: 7)
                            .fill(i == heights.count - 1 ? Color.brandRed : Color.redTint)
                            .frame(height: grown ? 150 * heights[i] : 8)
                            .animation(.spring(response: 0.7, dampingFraction: 0.75).delay(Double(i) * 0.06), value: grown)
                        Text(days[i]).font(.caption2.weight(.semibold)).foregroundStyle(Color.inkMuted)
                    }
                }
            }
            .frame(height: 175, alignment: .bottom)
            HStack(spacing: 10) {
                chip("person.2.fill", "Clients fidèles")
                chip("gift.fill", "Récompenses")
            }
        }
        .padding(20)
        .frame(width: 300)
        .background(Color.panel, in: .rect(cornerRadius: 24))
        .overlay(RoundedRectangle(cornerRadius: 24).strokeBorder(Color.rule, lineWidth: 1))
        .shadow(color: Color.ink.opacity(0.12), radius: 22, y: 12)
        .accessibilityElement()
        .accessibilityLabel("Exemple de graphique des passages de la semaine")
        .onChange(of: active, initial: true) { _, isActive in
            if reduceMotion { grown = true; return }
            grown = false
            if isActive { DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { grown = true } }
        }
    }

    private func chip(_ symbol: String, _ text: String) -> some View {
        Label(text, systemImage: symbol)
            .font(.caption.weight(.semibold))
            .lineLimit(1)
            .fixedSize()
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 10)
            .padding(.vertical, 7)
            .background(Color.panelSunk, in: .capsule)
    }
}
