import PassKit
import SwiftUI

struct CardDetailView: View {
    var cardId: String
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var detail: CardDetail?
    @State private var error: String?
    @State private var walletError: String?
    @State private var pass: IdentifiedPass?
    @State private var loadingPass = false
    @State private var confirmLeave = false

    var body: some View {
        ScrollView {
            if let detail {
                content(detail)
            } else if let error {
                ErrorText(message: error).padding(20)
            } else {
                ProgressView().padding(.top, 80)
            }
        }
        .background(Color.cream)
        .navigationTitle(detail?.card.name ?? "Ma carte")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .refreshable { await load() }
        .sheet(item: $pass) { AddPassSheet(pass: $0.pass).ignoresSafeArea() }
        .confirmationDialog("Retirer cette carte ?", isPresented: $confirmLeave, titleVisibility: .visible) {
            Button("Retirer la carte", role: .destructive) { Task { await leave() } }
        } message: {
            Text("Vous pourrez la récupérer avec son solde en scannant de nouveau l'affiche du commerce.")
        }
    }

    @ViewBuilder private func content(_ d: CardDetail) -> some View {
        let card = d.card
        VStack(alignment: .leading, spacing: 18) {
            CardFaceView(card: card)
            progress(card)

            if card.active {
                Panel {
                    LiveQRView(cardId: card.id)
                    if card.walletAvailable {
                        AddPassButton { Task { await addToWallet(card) } }
                            .frame(height: 48)
                            .frame(maxWidth: .infinity)
                            .disabled(loadingPass)
                            .padding(.top, 6)
                            .accessibilityLabel("Ajouter à Apple Wallet")
                        ErrorText(message: walletError)
                    }
                }
            } else {
                Panel { Text("Ce programme de fidélité est terminé. Votre historique reste consultable.").foregroundStyle(Color.inkMuted) }
            }

            Panel(title: "Historique") {
                if d.history.isEmpty {
                    Text("Aucun passage pour l'instant.").foregroundStyle(Color.inkMuted)
                } else {
                    ForEach(d.history) { h in
                        HStack {
                            Text(h.label).foregroundStyle(Color.ink)
                            Spacer()
                            Text(h.createdAt, format: .dateTime.day().month().hour().minute())
                                .font(.footnote).foregroundStyle(Color.inkMuted)
                        }
                        .padding(.vertical, 4)
                        if h.id != d.history.last?.id { Divider().overlay(Color.rule) }
                    }
                }
            }

            Panel(title: card.establishment.name) {
                if !card.description.isEmpty { Text(card.description).foregroundStyle(Color.ink) }
                let place = [card.establishment.address, card.establishment.city, card.establishment.phone].compactMap { $0 }.filter { !$0.isEmpty }
                if !place.isEmpty { Text(place.joined(separator: " · ")).foregroundStyle(Color.inkMuted) }
                if !card.terms.isEmpty { Text("Conditions : \(card.terms)").font(.footnote).foregroundStyle(Color.inkMuted) }
            }

            Button("Retirer cette carte", role: .destructive) { confirmLeave = true }
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Color.redDeep)
                .padding(.top, 4)
        }
        .padding(20)
    }

    private func progress(_ card: Card) -> some View {
        Group {
            if card.rewardReady {
                Text("Votre récompense est disponible : \(card.rewardLabel). Demandez-la au comptoir.").fontWeight(.bold)
            } else if card.isStamps {
                Text("Encore **\(card.remaining)** tampon\(card.remaining > 1 ? "s" : "") pour obtenir : \(card.rewardLabel).")
            } else {
                Text("Encore **\(card.remaining)** points pour obtenir : \(card.rewardLabel).")
            }
        }
        .font(.body)
        .foregroundStyle(Color.ink)
    }

    private func load() async {
        do {
            detail = try await session.call { try await $0.get("cards/\(cardId)") }
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func addToWallet(_ card: Card) async {
        loadingPass = true
        defer { loadingPass = false }
        do {
            let data = try await session.call { try await $0.request("GET", "cards/\(card.id)/pass") }
            pass = IdentifiedPass(pass: try PKPass(data: data))
            walletError = nil
        } catch let e as APIError {
            walletError = e.message
        } catch {
            walletError = "Le pass n'a pas pu être préparé. Réessayez."
        }
    }

    private func leave() async {
        do {
            _ = try await session.call { try await $0.request("DELETE", "cards/\(cardId)") }
            try? await session.loadCards()
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}
