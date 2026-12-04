import SwiftUI

/// Portefeuille : toutes les cartes du client. Toucher une carte l'ouvre pour la présenter au comptoir.
struct WalletView: View {
    @Environment(Session.self) private var session
    @State private var path = NavigationPath()
    @State private var showJoin = false
    @State private var joinCode: String?
    @State private var error: String?

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    if let error { ErrorText(message: error) }
                    if !session.cardsLoaded && error == nil {
                        ProgressView().frame(maxWidth: .infinity).padding(.top, 60)
                    } else if session.cards.isEmpty {
                        empty
                    } else {
                        Text("\(session.cards.count) carte\(session.cards.count > 1 ? "s" : ""). Touchez une carte pour la présenter au comptoir.")
                            .font(.subheadline).foregroundStyle(Color.inkMuted)
                        ForEach(session.cards) { card in
                            NavigationLink(value: card.id) {
                                VStack(alignment: .leading, spacing: 6) {
                                    CardFaceView(card: card)
                                    if !card.active {
                                        Text("Programme terminé")
                                            .font(.footnote.weight(.semibold))
                                            .foregroundStyle(Color.inkMuted)
                                    }
                                }
                            }
                            .buttonStyle(CardPressStyle())
                        }
                    }
                }
                .padding(20)
            }
            .background(Color.cream)
            .navigationTitle("Mes cartes")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button { showJoin = true } label: { Label("Ajouter une carte", systemImage: "qrcode.viewfinder") }
                }
            }
            .navigationDestination(for: String.self) { id in CardDetailView(cardId: id) }
            .refreshable { await load() }
            .task { await load() }
            .sheet(isPresented: $showJoin) {
                JoinView(initialCode: joinCode) { membershipId in
                    showJoin = false
                    joinCode = nil
                    Task {
                        await load()
                        // Laisse la feuille se refermer avant d'ouvrir la carte.
                        try? await Task.sleep(for: .milliseconds(350))
                        path.append(membershipId)
                    }
                }
            }
            .onChange(of: session.pendingJoinCode, initial: true) { _, code in
                guard let code else { return }
                session.pendingJoinCode = nil
                joinCode = code
                showJoin = true
            }
        }
    }

    private var empty: some View {
        Panel {
            Text("Ajoutez votre première carte").font(.display(22)).foregroundStyle(Color.ink)
            Text("Dans un commerce équipé d'Illusive, scannez l'affiche « Votre carte de fidélité ». La carte apparaîtra ici.")
                .foregroundStyle(Color.inkMuted)
            Button("Scanner une affiche") { showJoin = true }
                .buttonStyle(PrimaryButtonStyle())
                .padding(.top, 6)
        }
    }

    private func load() async {
        do {
            try await session.loadCards()
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }
}

struct CardPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(response: 0.3, dampingFraction: 0.7), value: configuration.isPressed)
    }
}
