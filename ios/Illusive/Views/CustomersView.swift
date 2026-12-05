import SwiftUI

/// Clients de l'établissement : recherche, filtres, fiche détaillée.
struct CustomersView: View {
    @Environment(Session.self) private var session
    @State private var query = ""
    @State private var filter = "all"
    @State private var customers: [CustomerRow] = []
    @State private var total = 0
    @State private var page = 1
    @State private var loading = false
    @State private var error: String?

    private let filters = [("all", "Tous"), ("recompense", "Récompense prête"), ("nouveaux", "Nouveaux"), ("inactifs", "Inactifs")]

    var body: some View {
        NavigationStack {
            List {
                Section {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(filters, id: \.0) { f in
                                Button(f.1) { filter = f.0 }
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(filter == f.0 ? Color.cream : Color.ink)
                                    .padding(.horizontal, 14).padding(.vertical, 8)
                                    .background(filter == f.0 ? Color.brandRed : Color.panel, in: .capsule)
                                    .overlay(Capsule().strokeBorder(filter == f.0 ? Color.brandRed : Color.rule, lineWidth: 1))
                                    .buttonStyle(.plain)
                            }
                        }
                    }
                    .listRowInsets(EdgeInsets(top: 4, leading: 16, bottom: 4, trailing: 16))
                    .listRowBackground(Color.clear)
                }
                if let error {
                    ErrorText(message: error).listRowBackground(Color.clear)
                } else if customers.isEmpty && !loading {
                    ContentUnavailableView(
                        query.isEmpty ? "Aucun client pour l'instant" : "Aucun résultat",
                        systemImage: "person.2",
                        description: Text(query.isEmpty ? "Les clients apparaissent ici dès qu'ils ajoutent votre carte." : "Essayez un autre nom ou e-mail.")
                    )
                    .listRowBackground(Color.clear)
                } else {
                    Section {
                        ForEach(customers) { c in
                            NavigationLink(value: CustomerLink(id: c.id)) { CustomerCell(customer: c) }
                                .listRowBackground(Color.panel)
                                .onAppear { if c.id == customers.last?.id && customers.count < total { Task { await load(more: true) } } }
                        }
                    } header: {
                        Text("\(total) client\(total > 1 ? "s" : "")")
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .background(Color.cream)
            .navigationTitle("Clients")
            .searchable(text: $query, prompt: "Nom ou e-mail")
            .refreshable { await load() }
            .task(id: "\(filter)|\(query)") {
                if !query.isEmpty { try? await Task.sleep(for: .milliseconds(300)) }
                if !Task.isCancelled { await load() }
            }
            .navigationDestination(for: CustomerLink.self) { CustomerDetailView(customerId: $0.id) }
        }
    }

    private func load(more: Bool = false) async {
        guard !loading else { return }
        loading = true
        defer { loading = false }
        let next = more ? page + 1 : 1
        struct R: Decodable { var customers: [CustomerRow]; var total: Int }
        var items = URLComponents()
        items.queryItems = [URLQueryItem(name: "q", value: query), URLQueryItem(name: "filter", value: filter), URLQueryItem(name: "page", value: "\(next)")]
        do {
            let r: R = try await session.call { try await $0.get("business/customers\(items.string ?? "")") }
            customers = more ? customers + r.customers : r.customers
            total = r.total
            page = next
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }
}

private struct CustomerCell: View {
    var customer: CustomerRow

    var body: some View {
        HStack(spacing: 12) {
            Text(initials)
                .font(.subheadline.weight(.heavy))
                .foregroundStyle(Color.brandRed)
                .frame(width: 42, height: 42)
                .background(Color.redTint, in: .circle)
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    Text(customer.name).font(.headline).foregroundStyle(Color.ink)
                    if customer.rewardReady { Image(systemName: "gift.fill").font(.caption).foregroundStyle(Color.brandRed) }
                }
                Text("\(customer.visits) passage\(customer.visits > 1 ? "s" : "")\(customer.lastVisitAt.map { " · " + $0.formatted(.relative(presentation: .named)) } ?? "")")
                    .font(.caption).foregroundStyle(Color.inkMuted)
            }
        }
        .padding(.vertical, 4)
    }

    private var initials: String {
        customer.name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
    }
}

struct CustomerDetailView: View {
    var customerId: String
    @Environment(Session.self) private var session
    @State private var customer: CustomerDetail?
    @State private var error: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if let c = customer {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(c.name).font(.display(34)).foregroundStyle(Color.ink)
                        Text(c.email).font(.subheadline).foregroundStyle(Color.inkMuted).textSelection(.enabled)
                        if let phone = c.phone { Text(phone).font(.subheadline).foregroundStyle(Color.inkMuted).textSelection(.enabled) }
                    }
                    ForEach(c.memberships) { m in
                        Panel(title: m.programName) {
                            HStack(alignment: .firstTextBaseline) {
                                Text("\(m.balance)").font(.display(32)).monospacedDigit()
                                Text("/ \(m.required) \(m.kind == "stamps" ? "tampons" : "points")").foregroundStyle(Color.inkMuted)
                                Spacer()
                                if m.revokedAt != nil {
                                    Text("Carte retirée").font(.caption.weight(.semibold)).foregroundStyle(Color.inkMuted)
                                } else if m.balance >= m.required {
                                    Label("Prête", systemImage: "gift.fill").font(.caption.weight(.bold)).foregroundStyle(Color.brandRed)
                                }
                            }
                            .foregroundStyle(Color.ink)
                            Text("Récompense : \(m.rewardLabel)").font(.footnote).foregroundStyle(Color.inkMuted)
                        }
                    }
                    if !c.history.isEmpty {
                        Panel(title: "Historique") {
                            VStack(spacing: 0) {
                                ForEach(c.history) { op in
                                    OperationRow(op: op, showCustomer: false)
                                    if op.id != c.history.last?.id { Divider().overlay(Color.rule) }
                                }
                            }
                        }
                    }
                } else if let error {
                    ErrorText(message: error)
                } else {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 60)
                }
            }
            .padding(20)
        }
        .background(Color.cream)
        .navigationBarTitleDisplayMode(.inline)
        .task {
            struct R: Decodable { var customer: CustomerDetail }
            do {
                let r: R = try await session.call { try await $0.get("business/customers/\(customerId)") }
                customer = r.customer
            } catch {
                self.error = error.localizedDescription
            }
        }
    }
}
