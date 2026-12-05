import SwiftUI

/// Accueil du commerçant : le scan en premier, puis la semaine en chiffres réels et les derniers passages.
struct HomeView: View {
    var onScan: () -> Void
    var onCards: () -> Void
    @Environment(Session.self) private var session
    @State private var showPoster = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    header
                    if session.business?.can("scan") == true { scanButton }
                    if let business = session.business, business.publishedPrograms == 0 { setup(business) }
                    if let d = session.dashboard {
                        week(d)
                        if !d.recentOperations.isEmpty { recent(d.recentOperations) }
                    }
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 24)
            }
            .background(Color.cream)
            .refreshable { await reload() }
            .task { await reload() }
            .navigationDestination(for: CustomerLink.self) { CustomerDetailView(customerId: $0.id) }
            .navigationDestination(isPresented: $showPoster) { PosterView() }
        }
    }

    private func reload() async {
        await session.loadBusiness()
        await session.loadDashboard()
    }

    private var greeting: String {
        let h = Calendar.current.component(.hour, from: .now)
        return h < 18 ? "Bonjour" : "Bonsoir"
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(greeting), \(session.business?.user.firstName ?? "")")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Color.inkMuted)
            Text(session.business?.establishment.name ?? "Illusive")
                .font(.display(38))
                .foregroundStyle(Color.ink)
                .lineLimit(2)
        }
        .padding(.top, 12)
    }

    private var scanButton: some View {
        Button(action: onScan) {
            HStack(spacing: 16) {
                Image(systemName: "qrcode.viewfinder")
                    .font(.system(size: 30, weight: .semibold))
                    .frame(width: 58, height: 58)
                    .background(Color.cream.opacity(0.16), in: .rect(cornerRadius: 16))
                VStack(alignment: .leading, spacing: 3) {
                    Text("Scanner une carte").font(.display(26))
                    Text("Tampons, points et récompenses").font(.subheadline).opacity(0.85)
                }
                Spacer()
                Image(systemName: "arrow.right").font(.headline)
            }
            .foregroundStyle(Color.cream)
            .padding(18)
            .background(Color.brandRed, in: .rect(cornerRadius: 22))
            .shadow(color: Color.brandRed.opacity(0.35), radius: 16, y: 8)
        }
        .buttonStyle(PressScale())
        .disabled(session.business?.canOperate == false)
    }

    private func setup(_ business: Business) -> some View {
        Panel(title: "Pour bien démarrer") {
            VStack(alignment: .leading, spacing: 14) {
                SetupRow(number: 1, title: "Créez votre carte de fidélité", text: "Récompense, nombre de tampons, couleurs et logo : dans l'onglet Cartes.") {
                    onCards()
                }
                SetupRow(number: 2, title: "Affichez votre QR code au comptoir", text: "Imprimez l'affiche : vos clients la scannent avec leur appareil photo, sans app à installer.") {
                    showPoster = true
                }
                SetupRow(number: 3, title: "Scannez à chaque passage", text: "Depuis l'onglet Scanner de cette app.", action: nil)
            }
        }
    }

    private func week(_ d: Dashboard) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Les \(d.periodDays) derniers jours").font(.headline).foregroundStyle(Color.ink)
                Spacer()
                NavigationLink { StatsView() } label: {
                    Text("Détails").font(.subheadline.weight(.semibold)).foregroundStyle(Color.brandRed)
                }
            }
            HStack(alignment: .top, spacing: 10) {
                StatTile(value: Int(d.visits.value), label: "Passages", previous: Int(d.visits.previous))
                StatTile(value: Int(d.activeCustomers.value), label: "Clients venus", previous: Int(d.activeCustomers.previous))
                StatTile(value: Int(d.rewardsRedeemed.value), label: "Récompenses", previous: Int(d.rewardsRedeemed.previous))
            }
            .fixedSize(horizontal: false, vertical: true)
            WeekBars(days: d.dailyVisits)
            if d.rewardsReadyCount > 0 {
                Label("\(d.rewardsReadyCount) client\(d.rewardsReadyCount > 1 ? "s ont" : " a") une récompense à retirer", systemImage: "gift.fill")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.redDeep)
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.redTint, in: .rect(cornerRadius: 12))
            }
        }
    }

    private func recent(_ ops: [Operation]) -> some View {
        Panel(title: "Derniers passages") {
            VStack(spacing: 0) {
                ForEach(ops) { op in
                    NavigationLink(value: CustomerLink(id: op.customerId ?? "")) {
                        OperationRow(op: op, showCustomer: true)
                    }
                    .disabled(op.customerId == nil || session.business?.can("customers.read") != true)
                    if op.id != ops.last?.id { Divider().overlay(Color.rule) }
                }
                if session.business?.can("operations.read") == true {
                    NavigationLink { OperationsView() } label: {
                        Text("Tout l'historique").font(.subheadline.weight(.semibold)).foregroundStyle(Color.brandRed)
                            .frame(maxWidth: .infinity, minHeight: 40)
                    }
                }
            }
        }
    }
}

struct CustomerLink: Hashable { var id: String }

private struct SetupRow: View {
    var number: Int
    var title: String
    var text: String
    var action: (() -> Void)?

    var body: some View {
        Button { action?() } label: {
            HStack(alignment: .top, spacing: 12) {
                Text("\(number)")
                    .font(.headline.weight(.heavy))
                    .foregroundStyle(Color.cream)
                    .frame(width: 30, height: 30)
                    .background(Color.brandRed, in: .circle)
                VStack(alignment: .leading, spacing: 3) {
                    Text(title).font(.subheadline.weight(.bold)).foregroundStyle(Color.ink)
                    Text(text).font(.footnote).foregroundStyle(Color.inkMuted).multilineTextAlignment(.leading)
                }
                Spacer(minLength: 0)
                if action != nil { Image(systemName: "arrow.up.right").font(.footnote.weight(.bold)).foregroundStyle(Color.brandRed) }
            }
        }
        .buttonStyle(.plain)
        .disabled(action == nil)
    }
}

private struct StatTile: View {
    var value: Int
    var label: String
    var previous: Int

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(value)").font(.display(30)).monospacedDigit().foregroundStyle(Color.ink).contentTransition(.numericText())
            Text(label).font(.caption.weight(.semibold)).foregroundStyle(Color.inkMuted).lineLimit(1).minimumScaleFactor(0.8)
            if previous > 0 || value > 0 {
                let delta = value - previous
                Text(delta == 0 ? "= semaine préc." : "\(delta > 0 ? "+" : "")\(delta) vs préc.")
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(delta >= 0 ? Color.ink.opacity(0.6) : Color.redDeep)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Color.panel, in: .rect(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.rule, lineWidth: 1))
        .accessibilityElement(children: .combine)
    }
}

private struct WeekBars: View {
    var days: [DailyVisits]
    private static let parse: DateFormatter = { let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; return f }()
    private static let weekday: DateFormatter = { let f = DateFormatter(); f.locale = Locale(identifier: "fr_FR"); f.dateFormat = "EEEEE"; return f }()

    var body: some View {
        let top = max(days.map(\.visits).max() ?? 0, 1)
        HStack(alignment: .bottom, spacing: 8) {
            ForEach(days) { d in
                VStack(spacing: 5) {
                    if d.visits > 0 { Text("\(d.visits)").font(.caption2.weight(.bold)).foregroundStyle(Color.ink) }
                    RoundedRectangle(cornerRadius: 6)
                        .fill(d.id == days.last?.id ? Color.brandRed : Color.redTint)
                        .frame(height: max(6, 90 * CGFloat(d.visits) / CGFloat(top)))
                    Text(Self.parse.date(from: d.day).map { Self.weekday.string(from: $0).uppercased() } ?? "")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(Color.inkMuted)
                }
                .frame(maxWidth: .infinity)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(d.day) : \(d.visits) passage\(d.visits > 1 ? "s" : "")")
            }
        }
        .frame(height: 130, alignment: .bottom)
        .padding(14)
        .background(Color.panel, in: .rect(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.rule, lineWidth: 1))
    }
}

struct OperationRow: View {
    var op: Operation
    var showCustomer: Bool

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: op.symbol)
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(op.kind == "reward_redeem" ? Color.cream : Color.brandRed)
                .frame(width: 36, height: 36)
                .background(op.kind == "reward_redeem" ? Color.brandRed : Color.redTint, in: .circle)
            VStack(alignment: .leading, spacing: 2) {
                Text(showCustomer ? (op.customerName ?? "Client") : op.label)
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                Text(showCustomer ? "\(op.label) · \(op.programName ?? "")" : (op.programName ?? ""))
                    .font(.caption).foregroundStyle(Color.inkMuted).lineLimit(1)
            }
            Spacer()
            Text(op.createdAt, format: .relative(presentation: .named))
                .font(.caption).foregroundStyle(Color.inkMuted)
        }
        .padding(.vertical, 10)
        .contentShape(Rectangle())
    }
}

struct PressScale: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
    }
}
