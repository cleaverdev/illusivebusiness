import SwiftUI

@main
struct IllusiveApp: App {
    @State private var session = Session()

    init() {
        // Titres de navigation : encre Illusive, graisse forte et chasse resserrée.
        let ink = UIColor(red: 0x2A / 255, green: 0x14 / 255, blue: 0x16 / 255, alpha: 1)
        func font(_ size: CGFloat) -> UIFont {
            let base = UIFont.systemFont(ofSize: size, weight: .heavy)
            let condensed = base.fontDescriptor.addingAttributes([
                .traits: [UIFontDescriptor.TraitKey.width: -0.2, UIFontDescriptor.TraitKey.weight: UIFont.Weight.heavy],
            ])
            return UIFont(descriptor: condensed, size: size)
        }
        let nav = UINavigationBar.appearance()
        nav.largeTitleTextAttributes = [.foregroundColor: ink, .font: font(36)]
        nav.titleTextAttributes = [.foregroundColor: ink, .font: font(18)]
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(session)
                .tint(Color.brandRed)
                .onOpenURL { url in
                    // Lien d'affiche : illusive://rejoindre/CODE ou https://…/rejoindre/CODE
                    if let code = Session.joinCode(from: url.absoluteString) { session.pendingJoinCode = code }
                }
        }
    }
}

struct RootView: View {
    @Environment(Session.self) private var session

    var body: some View {
        Group {
            if session.isSignedIn {
                MainTabs()
                    .transition(.opacity.combined(with: .scale(scale: 0.98)))
            } else {
                WelcomeView()
                    .transition(.opacity)
            }
        }
        .animation(.easeOut(duration: 0.3), value: session.isSignedIn)
    }
}

struct MainTabs: View {
    @Environment(Session.self) private var session

    var body: some View {
        TabView {
            Tab("Mes cartes", systemImage: "wallet.pass") {
                WalletView()
            }
            Tab("Compte", systemImage: "person.crop.circle") {
                AccountView()
            }
        }
        .task { await session.loadProfile() }
    }
}
