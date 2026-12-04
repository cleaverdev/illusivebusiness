import Foundation

struct User: Codable, Equatable {
    var id: String
    var email: String
    var firstName: String
    var lastName: String
    var phone: String?
}

struct CardDesign: Codable, Hashable {
    var background: String
    var foreground: String
    var label: String
    var stampShape: String
    var logoText: String
    var logoUrl: URL?
    var stripUrl: URL?
}

struct Establishment: Codable, Hashable {
    var id: String
    var name: String
    var address: String?
    var city: String?
    var phone: String?
}

struct Card: Codable, Identifiable, Hashable {
    var id: String
    var kind: String
    var name: String
    var description: String
    var rewardLabel: String
    var terms: String
    var required: Int
    var balance: Int
    var active: Bool
    var walletAvailable: Bool
    var joinedAt: Date
    var lastVisitAt: Date?
    var establishment: Establishment
    var design: CardDesign

    var isStamps: Bool { kind == "stamps" }
    var rewardReady: Bool { balance >= required }
    var remaining: Int { max(0, required - balance) }
}

struct HistoryItem: Codable, Identifiable, Hashable {
    var id: String
    var kind: String
    var amount: Int
    var createdAt: Date

    var label: String {
        switch kind {
        case "stamp_add": return amount > 1 ? "+\(amount) tampons" : "+1 tampon"
        case "points_credit": return "+\(amount) points"
        case "points_debit": return "−\(amount) points"
        case "reward_redeem": return "Récompense obtenue"
        default: return kind
        }
    }
}

struct CardDetail: Codable {
    var card: Card
    var history: [HistoryItem]
}

struct LiveCode: Codable {
    var code: String
    var expiresInSeconds: Int
}

struct JoinProgram: Codable, Identifiable, Hashable {
    var id: String
    var kind: String
    var name: String
    var description: String
    var rewardLabel: String
    var required: Int
    var membershipId: String?
    var design: CardDesign
}

struct JoinInfo: Codable {
    struct Place: Codable { var name: String; var city: String? }
    var establishment: Place
    var programs: [JoinProgram]
}

struct AuthResponse: Codable {
    var token: String
    var user: User
}
