import Foundation

enum Config {
    /// Adresse du serveur Illusive, réglée par configuration de build (ILLUSIVE_BASE_URL) :
    /// le serveur local en Debug, le site en ligne en Release.
    static let baseURL: URL = {
        let raw = Bundle.main.object(forInfoDictionaryKey: "IllusiveBaseURL") as? String ?? ""
        return URL(string: raw.trimmingCharacters(in: CharacterSet(charactersIn: "/"))) ?? URL(string: "https://illusivebusiness.vercel.app")!
    }()

    static var privacyURL: URL { baseURL.appending(path: "confidentialite") }
    static var termsURL: URL { baseURL.appending(path: "conditions") }
}

extension Config {
    /// Pages de l'espace commerçant du site (création des cartes, affiche, équipe).
    static var businessURL: URL { baseURL.appending(path: "business") }
    static var newCardURL: URL { baseURL.appending(path: "business/cartes/nouvelle") }
    static var posterURL: URL { baseURL.appending(path: "business/reglages/affiche") }
}
