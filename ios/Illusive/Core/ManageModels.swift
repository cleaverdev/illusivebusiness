import Foundation

// Modèles de gestion du commerce : cartes, équipe, historique, statistiques.

struct CardDesign: Codable, Hashable {
    var background: String
    var foreground: String
    var label: String
    var stampShape: String
    var logoText: String
    var logoUrl: URL?
    var stripUrl: URL?
    var logoMediaId: String?
    var stripMediaId: String?

    static let standard = CardDesign(background: "#CE2C37", foreground: "#F5EFDC", label: "#F3D9D2", stampShape: "round", logoText: "")
}

struct CardSummary: Codable, Hashable, Identifiable {
    var id: String
    var kind: String
    var status: String
    var name: String
    var rewardLabel: String
    var stampsRequired: Int?
    var pointsRequired: Int?
    var design: CardDesign
    var hasDraft: Bool
    var members: Int

    var required: Int { (kind == "stamps" ? stampsRequired : pointsRequired) ?? 0 }
}

/// Contenu d'une version de carte, éditable dans l'app.
struct CardContent: Codable, Hashable {
    var version: Int?
    var name: String
    var description: String
    var rewardLabel: String
    var stampsRequired: Int?
    var pointsRequired: Int?
    var pointsPerEuro: Double?
    var terms: String
    var design: CardDesign
    var publishedAt: Date?

    var payload: [String: Any] {
        var d: [String: Any] = [
            "background": design.background, "foreground": design.foreground, "label": design.label,
            "stampShape": design.stampShape, "logoText": design.logoText,
        ]
        d["logoMediaId"] = design.logoMediaId ?? NSNull()
        d["stripMediaId"] = design.stripMediaId ?? NSNull()
        var c: [String: Any] = [
            "name": name, "description": description, "rewardLabel": rewardLabel, "terms": terms, "design": d,
        ]
        c["stampsRequired"] = stampsRequired ?? NSNull()
        c["pointsRequired"] = pointsRequired ?? NSNull()
        c["pointsPerEuro"] = pointsPerEuro ?? NSNull()
        return c
    }

    /// Même règles que la publication côté serveur, affichées avant d'envoyer.
    func problems(kind: String) -> [String] {
        var list: [String] = []
        if name.trimmingCharacters(in: .whitespaces).isEmpty { list.append("Donnez un nom à la carte.") }
        if rewardLabel.trimmingCharacters(in: .whitespaces).isEmpty { list.append("Indiquez la récompense.") }
        if kind == "stamps", !(1...50).contains(stampsRequired ?? 0) { list.append("Le nombre de tampons doit être compris entre 1 et 50.") }
        if kind == "points" {
            if (pointsRequired ?? 0) <= 0 { list.append("Indiquez le nombre de points de la récompense.") }
            if (pointsPerEuro ?? 0) <= 0 { list.append("Indiquez combien de points rapporte un euro.") }
        }
        if ColorMath.contrast(design.background, design.foreground) < 3 {
            list.append("Le texte de la carte n'est pas assez lisible sur la couleur de fond.")
        }
        return list
    }
}

struct CardDetail: Codable, Hashable, Identifiable {
    var id: String
    var kind: String
    var status: String
    var members: Int
    var published: CardContent?
    var draft: CardContent?
    var history: [CardHistory]

    var current: CardContent? { draft ?? published }
}

struct CardHistory: Codable, Hashable {
    var version: Int
    var publishedAt: Date
    var name: String
}

enum ColorMath {
    /// Contraste WCAG entre deux couleurs « #RRGGBB » (même calcul que le site).
    static func contrast(_ a: String, _ b: String) -> Double {
        func lum(_ hex: String) -> Double {
            let s = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
            guard s.count == 6, let v = UInt32(s, radix: 16) else { return 0 }
            let parts = [Double((v >> 16) & 0xFF), Double((v >> 8) & 0xFF), Double(v & 0xFF)].map { c -> Double in
                let x = c / 255
                return x <= 0.03928 ? x / 12.92 : pow((x + 0.055) / 1.055, 2.4)
            }
            return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]
        }
        let l = [lum(a), lum(b)].sorted(by: >)
        return (l[0] + 0.05) / (l[1] + 0.05)
    }
}

// MARK: Équipe

struct TeamMember: Codable, Hashable, Identifiable {
    var id: String
    var name: String
    var email: String
    var role: String
    var permissions: [String]
    var active: Bool
    var lastOperationAt: Date?

    var roleLabel: String {
        switch role {
        case "owner": "Propriétaire"
        case "manager": "Responsable"
        default: "Employé"
        }
    }
}

struct TeamInvitation: Codable, Hashable, Identifiable {
    var id: String
    var email: String
    var role: String
    var expiresAt: Date
}

struct PermissionOption: Codable, Hashable, Identifiable {
    var id: String
    var label: String
    var locked: Bool
}

struct Team: Codable, Hashable {
    var members: [TeamMember]
    var invitations: [TeamInvitation]
    var permissions: [PermissionOption]
    var limit: Int?
    var canInvite: Bool
}

// MARK: Historique et statistiques

struct StaffRef: Codable, Hashable, Identifiable {
    var id: String
    var name: String
}

struct OperationsPage: Codable {
    var operations: [Operation]
    var total: Int
    var page: Int
    var pageSize: Int
    var staff: [StaffRef]
}

struct ProgramStats: Codable, Hashable, Identifiable {
    var id: String
    var name: String
    var status: String
    var members: Int
    var newMembers: Int
    var visits: Int
    var rewards: Int
}

struct Stats: Codable, Equatable {
    struct Weekday: Codable, Hashable { var label: String; var visits: Int }
    struct Hour: Codable, Hashable { var hour: Int; var visits: Int }
    struct Staff: Codable, Hashable { var name: String; var operations: Int; var rewards: Int }
    var periodDays: Int
    var visits: Metric
    var activeCustomers: Metric
    var rewardsRedeemed: Metric
    var dailyVisits: [DailyVisits]
    var programs: [ProgramStats]
    var weekdays: [Weekday]
    var hours: [Hour]
    var staff: [Staff]
    var newCustomers: Int
    var totalCustomers: Int
}
