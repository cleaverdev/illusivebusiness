import Foundation

struct BusinessUser: Codable, Equatable {
    var id: String
    var email: String
    var firstName: String
    var lastName: String
}

struct Establishment: Codable, Hashable {
    var id: String
    var name: String
    var city: String?
    var address: String?
    var phone: String?
    var joinCode: String
    var joinUrl: URL
    /// Rappel de proximité Apple Wallet (message nil = désactivé).
    var latitude: Double?
    var longitude: Double?
    var nearbyMessage: String?
}

struct EstablishmentRef: Codable, Hashable, Identifiable {
    var id: String
    var name: String
}

/// Commerçant connecté : profil, établissement choisi et droits (vérifiés de nouveau par le serveur).
struct Business: Codable, Equatable {
    var user: BusinessUser
    var role: String
    var permissions: [String]
    var canOperate: Bool
    var establishment: Establishment
    var establishments: [EstablishmentRef]
    var publishedPrograms: Int

    func can(_ permission: String) -> Bool { permissions.contains(permission) }
    var roleLabel: String {
        switch role {
        case "owner": "Propriétaire"
        case "manager": "Responsable"
        default: "Employé"
        }
    }
}

struct Metric: Codable, Hashable {
    var value: Double
    var previous: Double
}

struct DailyVisits: Codable, Hashable, Identifiable {
    var day: String
    var visits: Int
    var id: String { day }
}

struct Operation: Codable, Hashable, Identifiable {
    var id: String
    var createdAt: Date
    var customerId: String?
    var customerName: String?
    var programName: String?
    var kind: String
    var amount: Int
    var balanceAfter: Int?
    var staffName: String?

    var label: String {
        switch kind {
        case "stamp_add": "+\(amount) tampon\(amount > 1 ? "s" : "")"
        case "points_credit": "+\(amount) point\(amount > 1 ? "s" : "")"
        case "points_debit": "−\(amount) point\(amount > 1 ? "s" : "")"
        case "reward_redeem": "Récompense remise"
        default: kind
        }
    }

    var symbol: String { kind == "reward_redeem" ? "gift.fill" : "plus.circle.fill" }
}

struct Dashboard: Codable, Equatable {
    var periodDays: Int
    var publishedPrograms: Int
    var visits: Metric
    var activeCustomers: Metric
    var rewardsRedeemed: Metric
    var dailyVisits: [DailyVisits]
    var rewardsReadyCount: Int
    var recentOperations: [Operation]
}

/// Carte lue au comptoir (étape 1). Aucun solde n'a encore changé.
struct ScanCard: Codable, Equatable {
    var intentId: String
    var customerName: String
    var programName: String
    var kind: String
    var balance: Int
    var required: Int
    var rewardLabel: String
    var pointsPerEuro: Double?
    var rewardReady: Bool
}

struct ApplyResult: Codable, Equatable {
    var balance: Int
    var required: Int
    var kind: String
    var summary: String
    /// Pour annuler ce passage tout de suite après (erreur au comptoir).
    var intentId: String?
    var undoSeconds: Int?
}

struct CustomerRow: Codable, Hashable, Identifiable {
    var id: String
    var name: String
    var email: String
    var cards: Int
    var visits: Int
    var lastVisitAt: Date?
    var joinedAt: Date
    var rewardReady: Bool
}

struct CustomerMembership: Codable, Hashable, Identifiable {
    var id: String
    var programName: String
    var programStatus: String
    var kind: String
    var balance: Int
    var required: Int
    var rewardLabel: String
    var joinedAt: Date
    var lastVisitAt: Date?
    var revokedAt: Date?
}

struct CustomerDetail: Codable, Hashable {
    var id: String
    var name: String
    var email: String
    var phone: String?
    var memberships: [CustomerMembership]
    var history: [Operation]
}

/// Réponses de l'accueil : qui, quel commerce, comment vous nous avez connus.
struct OnboardingAnswers {
    var firstName = ""
    var lastName = ""
    var business = ""
    var city = ""
    var businessType: String?
    var referralSource: String?
    var email = ""
    var password = ""
    var acceptTerms = false

    var payload: [String: Any] {
        [
            "firstName": firstName, "lastName": lastName, "business": business, "city": city,
            "businessType": businessType ?? NSNull(), "referralSource": referralSource ?? NSNull(),
            "email": email, "password": password, "acceptTerms": acceptTerms,
        ]
    }
}
