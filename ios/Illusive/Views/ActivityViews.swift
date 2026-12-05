import SwiftUI

/// Historique complet des opérations, filtrable par type et par membre de l'équipe.
struct OperationsView: View {
    @Environment(Session.self) private var session
    @State private var operations: [Operation] = []
    @State private var staff: [StaffRef] = []
    @State private var total = 0
    @State private var page = 1
    @State private var kind = ""
    @State private var staffId = ""
    @State private var loading = false
    @State private var error: String?

    private let kinds = [("", "Tout"), ("stamp_add", "Tampons"), ("points_credit", "Points"), ("reward_redeem", "Récompenses")]

    var body: some View {
        List {
            Section {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(kinds, id: \.0) { k in Chip(title: k.1, on: kind == k.0) { kind = k.0 } }
                        if staff.count > 1 {
                            Menu {
                                Button("Toute l'équipe") { staffId = "" }
                                ForEach(staff) { s in Button(s.name) { staffId = s.id } }
                            } label: {
                                Chip(title: staff.first { $0.id == staffId }?.name ?? "Toute l'équipe", on: !staffId.isEmpty, symbol: "chevron.down") {}
                                    .allowsHitTesting(false)
                            }
                        }
                    }
                }
                .listRowInsets(EdgeInsets(top: 4, leading: 16, bottom: 4, trailing: 16))
                .listRowBackground(Color.clear)
            }
            if let error {
                ErrorText(message: error).listRowBackground(Color.clear)
            } else if operations.isEmpty && !loading {
                ContentUnavailableView("Aucune opération", systemImage: "clock",
                                       description: Text("Chaque passage validé au comptoir apparaît ici, avec l'heure et le nom de qui l'a validé."))
                    .listRowBackground(Color.clear)
            } else {
                Section {
                    ForEach(operations) { op in
                        VStack(alignment: .leading, spacing: 0) {
                            OperationRow(op: op, showCustomer: true)
                            if let name = op.staffName {
                                Text("Validé par \(name)\(op.balanceAfter.map { " · solde \($0)" } ?? "")")
                                    .font(.caption2).foregroundStyle(Color.inkMuted)
                                    .padding(.leading, 48).padding(.bottom, 6)
                            }
                        }
                        .listRowBackground(Color.panel)
                        .onAppear { if op.id == operations.last?.id && operations.count < total { Task { await load(more: true) } } }
                    }
                } header: {
                    Text("\(total) opération\(total > 1 ? "s" : "")")
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Color.cream)
        .navigationTitle("Historique")
        .refreshable { await load() }
        .task(id: "\(kind)|\(staffId)") { await load() }
    }

    private func load(more: Bool = false) async {
        guard !loading else { return }
        loading = true
        defer { loading = false }
        let next = more ? page + 1 : 1
        var q = URLComponents()
        q.queryItems = [URLQueryItem(name: "page", value: "\(next)")]
        if !kind.isEmpty { q.queryItems?.append(URLQueryItem(name: "kind", value: kind)) }
        if !staffId.isEmpty { q.queryItems?.append(URLQueryItem(name: "staffId", value: staffId)) }
        do {
            let r: OperationsPage = try await session.call { try await $0.get("business/operations\(q.string ?? "")") }
            operations = more ? operations + r.operations : r.operations
            total = r.total
            staff = r.staff
            page = next
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }
}

struct Chip: View {
    var title: String
    var on: Bool
    var symbol: String? = nil
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 4) {
                Text(title).lineLimit(1)
                if let symbol { Image(systemName: symbol).font(.caption2.weight(.bold)) }
            }
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(on ? Color.cream : Color.ink)
            .padding(.horizontal, 14).padding(.vertical, 8)
            .background(on ? Color.brandRed : Color.panel, in: .capsule)
            .overlay(Capsule().strokeBorder(on ? Color.brandRed : Color.rule, lineWidth: 1))
            .fixedSize()
        }
        .buttonStyle(.plain)
    }
}

/// Statistiques détaillées : chiffres réels de l'établissement sur 7, 30 ou 90 jours.
struct StatsView: View {
    @Environment(Session.self) private var session
    @State private var days = 30
    @State private var stats: Stats?
    @State private var error: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Picker("Période", selection: $days) {
                    Text("7 jours").tag(7)
                    Text("30 jours").tag(30)
                    Text("90 jours").tag(90)
                }
                .pickerStyle(.segmented)
                ErrorText(message: error)
                if let s = stats {
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                        Tile(value: Int(s.visits.value), label: "Passages", previous: Int(s.visits.previous))
                        Tile(value: Int(s.activeCustomers.value), label: "Clients venus", previous: Int(s.activeCustomers.previous))
                        Tile(value: Int(s.rewardsRedeemed.value), label: "Récompenses remises", previous: Int(s.rewardsRedeemed.previous))
                        Tile(value: s.newCustomers, label: "Nouveaux clients", previous: nil, note: "\(s.totalCustomers) au total")
                    }
                    if !s.programs.isEmpty {
                        Panel(title: "Par carte") {
                            ForEach(s.programs) { p in
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(p.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                    Text([plural(p.members, "client"), plural(p.newMembers, "nouveau", "nouveaux"), plural(p.visits, "passage"), plural(p.rewards, "récompense")].joined(separator: " · "))
                                        .font(.caption).foregroundStyle(Color.inkMuted)
                                }
                                .padding(.vertical, 4)
                            }
                        }
                    }
                    Panel(title: "Jours de la semaine") { Bars(items: s.weekdays.map { ($0.label, $0.visits) }) }
                    Panel(title: "Heures d'affluence") {
                        Bars(items: hourItems(s.hours), compact: true)
                    }
                    if !s.staff.isEmpty {
                        Panel(title: "Équipe") {
                            ForEach(s.staff, id: \.name) { m in
                                HStack {
                                    Text(m.name).font(.subheadline).foregroundStyle(Color.ink)
                                    Spacer()
                                    Text("\(plural(m.operations, "opération")) · \(plural(m.rewards, "récompense"))").font(.caption).foregroundStyle(Color.inkMuted)
                                }
                                .padding(.vertical, 2)
                            }
                        }
                    }
                } else if error == nil {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 40)
                }
            }
            .padding(20)
        }
        .background(Color.cream)
        .navigationTitle("Statistiques")
        .refreshable { await load() }
        .task(id: days) { await load() }
    }

    /// Une journée de commerce complète (8h-20h), élargie si des passages tombent en dehors.
    private func hourItems(_ hours: [Stats.Hour]) -> [(String, Int)] {
        let byHour = Dictionary(hours.map { ($0.hour, $0.visits) }, uniquingKeysWith: +)
        let used = hours.filter { $0.visits > 0 }.map(\.hour)
        let range = min(8, used.min() ?? 8)...max(20, used.max() ?? 20)
        return range.map { ("\($0)h", byHour[$0] ?? 0) }
    }

    private func plural(_ n: Int, _ one: String, _ many: String? = nil) -> String {
        "\(n) \(n > 1 ? (many ?? one + "s") : one)"
    }

    private func load() async {
        do {
            stats = try await session.call { try await $0.get("business/stats?days=\(days)") }
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }

    private struct Tile: View {
        var value: Int
        var label: String
        var previous: Int?
        var note: String? = nil

        var body: some View {
            VStack(alignment: .leading, spacing: 4) {
                Text("\(value)").font(.display(30)).monospacedDigit().foregroundStyle(Color.ink)
                Text(label).font(.caption.weight(.semibold)).foregroundStyle(Color.inkMuted)
                if let note {
                    Text(note).font(.caption2.weight(.semibold)).foregroundStyle(Color.ink.opacity(0.6))
                } else if let previous, previous > 0 || value > 0 {
                    let delta = value - previous
                    Text(delta == 0 ? "= période préc." : "\(delta > 0 ? "+" : "")\(delta) vs période préc.")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(delta >= 0 ? Color.ink.opacity(0.6) : Color.redDeep)
                }
            }
            .padding(12)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color.panel, in: .rect(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.rule, lineWidth: 1))
        }
    }

    private struct Bars: View {
        var items: [(String, Int)]
        var compact = false

        var body: some View {
            let top = max(items.map(\.1).max() ?? 0, 1)
            HStack(alignment: .bottom, spacing: compact ? 3 : 8) {
                ForEach(items.indices, id: \.self) { i in
                    VStack(spacing: 4) {
                        RoundedRectangle(cornerRadius: compact ? 3 : 5)
                            .fill(items[i].1 == top && items[i].1 > 0 ? Color.brandRed : Color.redTint)
                            .frame(height: max(4, 80 * CGFloat(items[i].1) / CGFloat(top)))
                        Text(items[i].0).font(.system(size: compact ? 8 : 11, weight: .semibold)).foregroundStyle(Color.inkMuted)
                            .lineLimit(1).fixedSize()
                    }
                    .frame(maxWidth: .infinity)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(items[i].0) : \(items[i].1) passages")
                }
            }
            .frame(height: 104, alignment: .bottom)
        }
    }
}
