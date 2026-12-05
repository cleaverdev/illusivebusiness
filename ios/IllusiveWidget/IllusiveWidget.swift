import Security
import SwiftUI
import WidgetKit

/// Widget « Aujourd'hui » : passages et récompenses du jour, d'un coup d'œil depuis l'écran d'accueil
/// ou l'écran verrouillé. Lit la session dans le trousseau partagé avec l'app, en lecture seule.
@main
struct IllusiveWidgets: WidgetBundle {
    var body: some Widget { TodayWidget() }
}

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "fr.illusive.today", provider: TodayProvider()) { entry in
            TodayView(entry: entry)
                .containerBackground(for: .widget) { Brand.cream }
                .widgetURL(URL(string: "illusive://accueil"))
        }
        .configurationDisplayName("Aujourd'hui")
        .description("Les passages et récompenses du jour dans votre établissement.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

// ——— Données ———

struct TodayEntry: TimelineEntry {
    enum State { case ready, signedOut, noAccess, offline, placeholder }
    var date: Date
    var state: State
    var establishment = ""
    var visits = 0
    var rewards = 0
    var lastVisitAt: Date?

    static let placeholder = TodayEntry(date: .now, state: .placeholder, establishment: "Votre commerce", visits: 0, rewards: 0)
}

struct TodayProvider: TimelineProvider {
    func placeholder(in context: Context) -> TodayEntry { .placeholder }

    func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
        if context.isPreview { completion(.placeholder); return }
        Task { completion(await TodayLoader.load()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
        Task {
            let entry = await TodayLoader.load()
            // Toutes les 15 minutes ; l'app demande aussi une mise à jour après chaque passage validé.
            completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(15 * 60))))
        }
    }
}

enum TodayLoader {
    private struct Response: Decodable {
        var establishmentName: String
        var visits: Int
        var rewards: Int
        var lastVisitAt: Date?
    }

    static func load() async -> TodayEntry {
        guard let token = SharedKeychain.read("token"),
              let base = Bundle.main.object(forInfoDictionaryKey: "IllusiveBaseURL") as? String,
              let url = URL(string: base + "/api/app/v1/business/today") else {
            return TodayEntry(date: .now, state: .signedOut)
        }
        var req = URLRequest(url: url, timeoutInterval: 15)
        req.setValue("Bearer \(token)", forHTTPHeaderField: "authorization")
        if let id = SharedKeychain.read("establishment") { req.setValue(id, forHTTPHeaderField: "x-establishment") }
        do {
            let (data, response) = try await URLSession.shared.data(for: req)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            if status == 401 { return TodayEntry(date: .now, state: .signedOut) }
            if status == 403 { return TodayEntry(date: .now, state: .noAccess) }
            guard status == 200 else { return TodayEntry(date: .now, state: .offline) }
            let decoder = JSONDecoder()
            decoder.dateDecodingStrategy = .custom { d in
                let s = try d.singleValueContainer().decode(String.self)
                let f = ISO8601DateFormatter()
                f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
                if let date = f.date(from: s) { return date }
                f.formatOptions = [.withInternetDateTime]
                if let date = f.date(from: s) { return date }
                throw DecodingError.dataCorruptedError(in: try d.singleValueContainer(), debugDescription: "date")
            }
            let r = try decoder.decode(Response.self, from: data)
            return TodayEntry(date: .now, state: .ready, establishment: r.establishmentName, visits: r.visits, rewards: r.rewards, lastVisitAt: r.lastVisitAt)
        } catch {
            return TodayEntry(date: .now, state: .offline)
        }
    }
}

/// Lecture seule du trousseau partagé avec l'app (même service, même groupe).
enum SharedKeychain {
    static func read(_ account: String) -> String? {
        var query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "fr.illusive.client.session",
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        if let group = Bundle.main.object(forInfoDictionaryKey: "IllusiveKeychainGroup") as? String {
            query[kSecAttrAccessGroup as String] = group
        }
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess, let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
}

// ——— Affichage ———

enum Brand {
    static let cream = Color(red: 0xF5 / 255, green: 0xEF / 255, blue: 0xDC / 255)
    static let red = Color(red: 0xCE / 255, green: 0x2C / 255, blue: 0x37 / 255)
    static let ink = Color(red: 0x2A / 255, green: 0x14 / 255, blue: 0x16 / 255)
    static let muted = Color(red: 0x6E / 255, green: 0x54 / 255, blue: 0x52 / 255)
    static func display(_ size: CGFloat) -> Font { .system(size: size, weight: .heavy).width(.condensed) }
}

struct TodayView: View {
    var entry: TodayEntry
    @Environment(\.widgetFamily) private var family

    private var visitsLabel: String { entry.visits > 1 ? "passages" : "passage" }
    private var rewardsLabel: String { entry.rewards > 1 ? "récompenses" : "récompense" }

    var body: some View {
        switch family {
        case .accessoryInline:
            Text(entry.state == .ready ? "\(entry.visits) \(visitsLabel) aujourd'hui" : "Illusive")
        case .accessoryRectangular:
            rectangular
        case .systemMedium:
            medium
        default:
            small
        }
    }

    @ViewBuilder private var message: some View {
        switch entry.state {
        case .signedOut: Text("Ouvrez Illusive pour vous connecter.")
        case .noAccess: Text("Statistiques non autorisées sur ce compte.")
        case .offline: Text("Hors ligne. Nouvel essai bientôt.")
        default: EmptyView()
        }
    }

    private var hasData: Bool { entry.state == .ready || entry.state == .placeholder }

    private var small: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("AUJOURD'HUI").font(.system(size: 11, weight: .heavy)).tracking(1).foregroundStyle(Brand.red)
            if hasData {
                Spacer(minLength: 0)
                Text("\(entry.visits)").font(Brand.display(52)).monospacedDigit().foregroundStyle(Brand.ink)
                    .minimumScaleFactor(0.5).lineLimit(1)
                    .contentTransition(.numericText())
                Text(visitsLabel).font(.subheadline.weight(.semibold)).foregroundStyle(Brand.ink)
                Text(entry.rewards > 0 ? "\(entry.rewards) \(rewardsLabel)" : entry.establishment)
                    .font(.caption).foregroundStyle(Brand.muted).lineLimit(1)
            } else {
                Spacer(minLength: 0)
                message.font(.footnote.weight(.semibold)).foregroundStyle(Brand.ink)
                Spacer(minLength: 0)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .redacted(reason: entry.state == .placeholder ? .placeholder : [])
    }

    private var medium: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("AUJOURD'HUI").font(.system(size: 11, weight: .heavy)).tracking(1).foregroundStyle(Brand.red)
                Spacer()
                Text(entry.establishment).font(.caption.weight(.semibold)).foregroundStyle(Brand.muted).lineLimit(1)
            }
            if hasData {
                Spacer(minLength: 0)
                HStack(alignment: .lastTextBaseline, spacing: 24) {
                    stat(entry.visits, visitsLabel)
                    stat(entry.rewards, rewardsLabel)
                    Spacer(minLength: 0)
                }
                Text(entry.lastVisitAt.map { "Dernier passage à \($0.formatted(date: .omitted, time: .shortened))" } ?? "Aucun passage pour l'instant")
                    .font(.caption).foregroundStyle(Brand.muted)
            } else {
                Spacer(minLength: 0)
                message.font(.subheadline.weight(.semibold)).foregroundStyle(Brand.ink)
                Spacer(minLength: 0)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .redacted(reason: entry.state == .placeholder ? .placeholder : [])
    }

    private func stat(_ n: Int, _ label: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("\(n)").font(Brand.display(46)).monospacedDigit().foregroundStyle(Brand.ink)
            Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(Brand.ink)
        }
    }

    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text("Illusive · aujourd'hui").font(.caption2.weight(.semibold)).widgetAccentable()
            if entry.state == .ready {
                Text("\(entry.visits) \(visitsLabel)").font(.headline)
                Text("\(entry.rewards) \(rewardsLabel)").font(.caption)
            } else {
                message.font(.caption)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
