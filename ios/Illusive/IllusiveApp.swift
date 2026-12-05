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
                .preferredColorScheme(session.darkChrome ? .dark : .light)
        }
    }
}

struct RootView: View {
    @Environment(Session.self) private var session

    var body: some View {
        Group {
            switch session.phase {
            case .signedOut:
                EntryView().transition(.opacity)
            case .loading:
                ZStack {
                    Color.cream.ignoresSafeArea()
                    ProgressView().tint(Color.brandRed)
                }
            case .needsBusiness:
                OnboardingView(mode: .businessOnly) { Task { await session.signOut() } }
                    .transition(.move(edge: .bottom))
            case .ready:
                MainTabs().transition(.opacity.combined(with: .scale(scale: 0.98)))
            }
        }
        .animation(.easeOut(duration: 0.35), value: session.phase)
        .task { if session.phase == .loading { await session.loadBusiness() } }
    }
}

/// Avant connexion : l'intro, puis l'inscription en questions ou la connexion.
struct EntryView: View {
    @State private var route: Route?
    enum Route: String, Identifiable { case onboarding, login; var id: String { rawValue } }

    var body: some View {
        IntroView(onStart: { route = .onboarding }, onLogin: { route = .login })
            .fullScreenCover(item: Binding(get: { route == .onboarding ? route : nil }, set: { route = $0 })) { _ in
                OnboardingView(mode: .newAccount) { route = nil }
            }
            .sheet(item: Binding(get: { route == .login ? route : nil }, set: { route = $0 })) { _ in
                NavigationStack { LoginView() }
                    .presentationDragIndicator(.visible)
            }
    }
}

struct MainTabs: View {
    @Environment(Session.self) private var session
    @State private var tab = TabID.home
    enum TabID { case home, scan, customers, cards, settings }

    var body: some View {
        TabView(selection: $tab) {
            Tab("Accueil", systemImage: "house.fill", value: TabID.home) {
                HomeView(onScan: { tab = .scan }, onCards: { tab = .cards })
            }
            if session.business?.can("scan") == true {
                Tab("Scanner", systemImage: "qrcode.viewfinder", value: TabID.scan) {
                    ScanView(isActive: tab == .scan)
                }
            }
            if session.business?.can("customers.read") == true {
                Tab("Clients", systemImage: "person.2.fill", value: TabID.customers) {
                    CustomersView()
                }
            }
            if session.business?.can("cards.manage") == true {
                Tab("Cartes", systemImage: "rectangle.stack.fill", value: TabID.cards) {
                    CardsView()
                }
            }
            Tab("Réglages", systemImage: "gearshape.fill", value: TabID.settings) {
                SettingsView()
            }
        }
        // Barre d'état claire sur l'écran caméra (fond sombre), sombre ailleurs.
        .onChange(of: tab, initial: true) { _, t in session.darkChrome = t == .scan }
        .onDisappear { session.darkChrome = false }
    }
}
