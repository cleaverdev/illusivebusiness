import Foundation
import Observation

/// État de connexion de l'app : jeton (trousseau), profil et portefeuille.
@MainActor
@Observable
final class Session {
    private(set) var token: String?
    var user: User?
    var cards: [Card] = []
    var cardsLoaded = false
    /// Code d'affiche reçu par un lien (illusive://rejoindre/CODE ou https://…/rejoindre/CODE).
    var pendingJoinCode: String?

    init() {
        #if DEBUG
        // Tests dans le simulateur : jeton fourni au lancement (SIMCTL_CHILD_ILLUSIVE_DEBUG_TOKEN). Absent des versions publiées.
        if let debug = ProcessInfo.processInfo.environment["ILLUSIVE_DEBUG_TOKEN"], !debug.isEmpty { Keychain.save(debug) }
        #endif
        token = Keychain.read()
    }

    var api: APIClient { APIClient(token: token) }
    var isSignedIn: Bool { token != nil }

    func signIn(email: String, password: String) async throws {
        let r: AuthResponse = try await APIClient().send("POST", "auth/login", body: ["email": email, "password": password])
        adopt(r)
    }

    func register(email: String, password: String, firstName: String, lastName: String) async throws {
        let r: AuthResponse = try await APIClient().send(
            "POST", "auth/register",
            body: ["email": email, "password": password, "firstName": firstName, "lastName": lastName]
        )
        adopt(r)
    }

    private func adopt(_ r: AuthResponse) {
        Keychain.save(r.token)
        token = r.token
        user = r.user
        cards = []
        cardsLoaded = false
    }

    func signOut() async {
        let api = self.api
        clear()
        _ = try? await api.request("POST", "auth/logout")
    }

    func clear() {
        Keychain.delete()
        token = nil
        user = nil
        cards = []
        cardsLoaded = false
    }

    /// Exécute un appel ; une session expirée ramène à l'écran de connexion.
    func call<T>(_ work: (APIClient) async throws -> T) async throws -> T {
        do {
            return try await work(api)
        } catch let error as APIError where error.isUnauthorized {
            clear()
            throw error
        }
    }

    func loadProfile() async {
        struct R: Decodable { var user: User }
        if let r: R = try? await call({ try await $0.get("me") }) { user = r.user }
    }

    func loadCards() async throws {
        struct R: Decodable { var cards: [Card] }
        let r: R = try await call { try await $0.get("cards") }
        cards = r.cards
        cardsLoaded = true
    }

    func deleteAccount(password: String) async throws {
        struct R: Decodable { var ok: Bool }
        let _: R = try await call { try await $0.send("DELETE", "me", body: ["password": password]) }
        clear()
    }

    /// Extrait le code d'un commerce d'un QR d'affiche, d'un lien ou d'une saisie.
    static func joinCode(from raw: String) -> String? {
        let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if let url = URL(string: text), let i = url.pathComponents.firstIndex(of: "rejoindre"), url.pathComponents.count > i + 1 {
            return normalize(url.pathComponents[i + 1])
        }
        if let url = URL(string: text), url.scheme == "illusive", url.host() == "rejoindre" {
            return normalize(url.lastPathComponent)
        }
        return normalize(text)
    }

    private static func normalize(_ s: String) -> String? {
        let code = s.uppercased().filter { $0.isLetter || $0.isNumber }
        return (6...12).contains(code.count) && code.allSatisfy({ $0.isASCII }) ? code : nil
    }
}
