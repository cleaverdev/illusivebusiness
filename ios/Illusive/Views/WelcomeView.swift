import SwiftUI

/// Accueil avant connexion : la marque, ce que fait l'app, et les deux entrées.
struct WelcomeView: View {
    @State private var route: Route?
    enum Route: String, Identifiable { case login, register; var id: String { rawValue } }

    var body: some View {
        ZStack {
            Color.cream.ignoresSafeArea()
            VStack(spacing: 0) {
                Spacer(minLength: 24)
                Image("Emblem")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 132, height: 132)
                    .accessibilityHidden(true)
                Image("Wordmark")
                    .resizable()
                    .scaledToFit()
                    .frame(height: 46)
                    .padding(.top, 22)
                    .accessibilityLabel("Illusive")
                Text("Vos cartes de fidélité,\nau même endroit.")
                    .font(.display(30))
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.ink)
                    .padding(.top, 30)
                Text("Scannez l'affiche d'un commerce, ajoutez sa carte, présentez-la au comptoir. Vos tampons et vos points se mettent à jour tout seuls.")
                    .font(.body)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.inkMuted)
                    .padding(.top, 12)
                    .padding(.horizontal, 8)
                Spacer(minLength: 24)
                VStack(spacing: 12) {
                    Button("Créer mon compte") { route = .register }
                        .buttonStyle(PrimaryButtonStyle())
                    Button("J'ai déjà un compte") { route = .login }
                        .buttonStyle(SecondaryButtonStyle())
                }
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 12)
        }
        .sheet(item: $route) { r in
            NavigationStack {
                switch r {
                case .login: LoginView()
                case .register: RegisterView()
                }
            }
            .presentationDragIndicator(.visible)
        }
    }
}
