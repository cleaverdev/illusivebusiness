import SwiftUI

struct CardLink: Hashable { var id: String }

/// Cartes de fidélité de l'établissement : création, modification, publication, archivage.
struct CardsView: View {
    @Environment(Session.self) private var session
    @State private var cards: [CardSummary] = []
    @State private var loaded = false
    @State private var error: String?
    @State private var creating = false
    @State private var path: [CardLink] = []

    private var active: [CardSummary] { cards.filter { $0.status == "published" } }
    private var drafts: [CardSummary] { cards.filter { $0.status == "draft" } }
    private var archived: [CardSummary] { cards.filter { $0.status == "archived" } }

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    if let error { ErrorText(message: error) }
                    if loaded && cards.isEmpty { empty }
                    section("En service", active)
                    section("Brouillons", drafts)
                    section("Archivées", archived)
                }
                .padding(20)
            }
            .background(Color.cream)
            .navigationTitle("Cartes")
            .toolbar {
                if !cards.isEmpty {
                    ToolbarItem(placement: .primaryAction) {
                        Button { creating = true } label: { Image(systemName: "plus") }
                            .accessibilityLabel("Nouvelle carte")
                            .disabled(session.business?.canOperate == false)
                    }
                }
            }
            .refreshable { await load() }
            .task { await load() }
            .navigationDestination(for: CardLink.self) { link in
                CardEditorView(cardId: link.id, onChange: { Task { await load() } }, onOpen: { path.append(CardLink(id: $0)) })
            }
            .sheet(isPresented: $creating) {
                NewCardSheet { id in
                    creating = false
                    Task {
                        await load()
                        await session.loadBusiness()
                        path.append(CardLink(id: id))
                    }
                }
                .presentationDetents([.large])
            }
        }
    }

    private func load() async {
        struct R: Decodable { var cards: [CardSummary] }
        do {
            let r: R = try await session.call { try await $0.get("business/cards") }
            cards = r.cards
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
        loaded = true
    }

    private var empty: some View {
        VStack(alignment: .leading, spacing: 14) {
            CardPreview(kind: "stamps", name: "Votre carte", rewardLabel: "Une prestation offerte", required: 10, balance: 3,
                        design: .standard, establishmentName: session.business?.establishment.name ?? "")
                .overlay(alignment: .topTrailing) {
                    Text("EXEMPLE").font(.caption2.weight(.heavy)).tracking(1)
                        .padding(.horizontal, 8).padding(.vertical, 4)
                        .background(Color.ink.opacity(0.75), in: .capsule)
                        .foregroundStyle(Color.cream)
                        .padding(10)
                }
            Text("Créez votre première carte").font(.display(28)).foregroundStyle(Color.ink)
            Text("Choisissez tampons ou points, la récompense et vos couleurs. Vos clients l'ajoutent ensuite depuis le QR de votre comptoir.")
                .font(.subheadline).foregroundStyle(Color.inkMuted)
            Button("Créer une carte") { creating = true }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(session.business?.canOperate == false)
        }
    }

    @ViewBuilder private func section(_ title: String, _ list: [CardSummary]) -> some View {
        if !list.isEmpty {
            VStack(alignment: .leading, spacing: 10) {
                Text(title).font(.headline).foregroundStyle(Color.ink)
                ForEach(list) { card in
                    NavigationLink(value: CardLink(id: card.id)) { CardRow(card: card) }
                        .buttonStyle(PressScale())
                }
            }
        }
    }
}

private struct CardRow: View {
    var card: CardSummary

    var body: some View {
        HStack(spacing: 14) {
            ZStack {
                RoundedRectangle(cornerRadius: 10).fill(Color(hex: card.design.background))
                Image(systemName: card.kind == "stamps" ? "seal.fill" : "star.circle.fill")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(Color(hex: card.design.foreground))
            }
            .frame(width: 54, height: 54)
            .opacity(card.status == "archived" ? 0.5 : 1)
            VStack(alignment: .leading, spacing: 3) {
                Text(card.name).font(.headline).foregroundStyle(Color.ink).lineLimit(1)
                Text("\(card.required) \(card.kind == "stamps" ? "tampons" : "points") · \(card.rewardLabel)")
                    .font(.caption).foregroundStyle(Color.inkMuted).lineLimit(1)
                HStack(spacing: 6) {
                    Text("\(card.members) client\(card.members > 1 ? "s" : "")")
                    if card.hasDraft && card.status == "published" {
                        Text("· Modifications non publiées").foregroundStyle(Color.redDeep)
                    }
                }
                .font(.caption.weight(.semibold)).foregroundStyle(Color.inkMuted)
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Color.inkMuted)
        }
        .padding(12)
        .background(Color.panel, in: .rect(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Color.rule, lineWidth: 1))
        .contentShape(Rectangle())
    }
}

/// Nouvelle carte : le type, puis le nom. Le reste se règle dans l'éditeur.
private struct NewCardSheet: View {
    var onCreated: (String) -> Void
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var kind = "stamps"
    @State private var name = ""
    @State private var busy = false
    @State private var error: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Text("Nouvelle carte").font(.display(34)).foregroundStyle(Color.ink)
                    Text("Comment vos clients gagnent-ils leur récompense ?").font(.subheadline).foregroundStyle(Color.inkMuted)
                    HStack(spacing: 12) {
                        choice("stamps", "seal.fill", "Tampons", "1 passage = 1 tampon. Simple, idéal au café ou chez le coiffeur.")
                        choice("points", "star.circle.fill", "Points", "Points selon le montant dépensé. Idéal en boutique.")
                    }
                    FormField(label: "Nom de la carte") {
                        TextField("", text: $name, prompt: Text(kind == "stamps" ? "Carte café" : "Carte privilège"))
                            .submitLabel(.done)
                    }
                    ErrorText(message: error)
                    Button {
                        Task { await create() }
                    } label: {
                        if busy { ProgressView().tint(Color.cream) } else { Text("Créer et personnaliser") }
                    }
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(busy)
                }
                .padding(24)
            }
            .background(Color.cream)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Annuler") { dismiss() } } }
        }
    }

    private func choice(_ value: String, _ symbol: String, _ title: String, _ text: String) -> some View {
        let on = kind == value
        return Button {
            Haptics.tap()
            withAnimation(.snappy) { kind = value }
        } label: {
            VStack(alignment: .leading, spacing: 8) {
                Image(systemName: symbol).font(.title2.weight(.semibold))
                    .foregroundStyle(on ? Color.cream : Color.brandRed)
                Text(title).font(.headline).foregroundStyle(on ? Color.cream : Color.ink)
                Text(text).font(.caption).foregroundStyle(on ? Color.cream.opacity(0.85) : Color.inkMuted)
                    .multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
            }
            .padding(14)
            .frame(maxWidth: .infinity, minHeight: 150, alignment: .topLeading)
            .background(on ? Color.brandRed : Color.panel, in: .rect(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(on ? Color.brandRed : Color.rule, lineWidth: 1))
        }
        .buttonStyle(PressScale())
        .accessibilityAddTraits(on ? .isSelected : [])
    }

    private func create() async {
        busy = true
        defer { busy = false }
        struct R: Decodable { var id: String }
        do {
            let r: R = try await session.call { try await $0.send("POST", "business/cards", body: ["kind": kind, "name": name]) }
            Haptics.success()
            onCreated(r.id)
        } catch {
            self.error = error.localizedDescription
        }
    }
}
