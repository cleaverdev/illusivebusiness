import Foundation
import Observation
import WidgetKit

/// État de connexion du commerçant : jeton (trousseau), commerce et établissement choisi.
@MainActor
@Observable
final class Session {
    enum Phase: Equatable { case signedOut, loading, needsBusiness, ready }

    private(set) var token: String?
    private(set) var phase: Phase = .signedOut
    /// Vrai quand l'écran affiché est sombre (caméra) : la barre d'état passe en clair.
    var darkChrome = false
    var business: Business?
    var dashboard: Dashboard?
    /// Établissement choisi, transmis au serveur à chaque appel (en-tête X-Establishment).
    private(set) var establishmentId: String? = UserDefaults.standard.string(forKey: "establishmentId")

    init() {
        #if DEBUG
        // Tests dans le simulateur : jeton fourni au lancement (SIMCTL_CHILD_ILLUSIVE_DEBUG_TOKEN). Absent des versions publiées.
        if let debug = ProcessInfo.processInfo.environment["ILLUSIVE_DEBUG_TOKEN"], !debug.isEmpty { Keychain.save(debug) }
        #endif
        token = Keychain.read()
        if token != nil { phase = .loading }
    }

    var api: APIClient { APIClient(token: token, establishmentId: establishmentId) }

    // ——— Connexion ———

    func signIn(email: String, password: String) async throws {
        struct R: Decodable { var token: String }
        let r: R = try await APIClient().send("POST", "auth/login", body: ["email": email, "password": password])
        adopt(r.token)
        await loadBusiness()
    }

    /// Inscription complète depuis l'accueil : compte, commerce et période d'essai.
    func register(_ answers: OnboardingAnswers) async throws {
        struct R: Decodable { var token: String; var business: Business? }
        let r: R = try await APIClient().send("POST", "business/register", body: answers.payload)
        adopt(r.token)
        business = r.business
        phase = r.business == nil ? .needsBusiness : .ready
    }

    /// Compte existant sans commerce : il ouvre le sien.
    func createBusiness(_ answers: OnboardingAnswers) async throws {
        struct R: Decodable { var business: Business? }
        var body = answers.payload
        ["firstName", "lastName", "email", "password"].forEach { body.removeValue(forKey: $0) }
        let r: R = try await call { try await $0.send("POST", "business/establishment", body: body) }
        business = r.business
        phase = .ready
    }

    private func adopt(_ token: String) {
        Keychain.save(token)
        self.token = token
        phase = .loading
    }

    func loadBusiness() async {
        guard token != nil else { phase = .signedOut; return }
        struct R: Decodable { var business: Business }
        do {
            let r: R = try await call { try await $0.get("business/me") }
            business = r.business
            phase = .ready
            syncWidget()
        } catch let error as APIError where error.status == 403 {
            phase = .needsBusiness
        } catch let error as APIError where error.isUnauthorized {
            phase = .signedOut
        } catch {
            // Hors ligne : on garde ce qui est connu.
            phase = business == nil ? .needsBusiness : .ready
        }
    }

    func loadDashboard() async {
        guard business?.can("stats.read") == true else { dashboard = nil; return }
        dashboard = try? await call { try await $0.get("business/dashboard") }
    }

    /// Le widget lit le jeton et l'établissement dans le trousseau partagé, puis se met à jour.
    func syncWidget() {
        if let id = business?.establishment.id, Keychain.read("establishment") != id { Keychain.save(id, as: "establishment") }
        WidgetCenter.shared.reloadAllTimelines()
    }

    func choose(establishment id: String) async {
        establishmentId = id
        UserDefaults.standard.set(id, forKey: "establishmentId")
        dashboard = nil
        await loadBusiness()
        await loadDashboard()
    }

    func signOut() async {
        let api = self.api
        clear()
        _ = try? await api.request("POST", "auth/logout")
    }

    func clear() {
        Keychain.delete()
        token = nil
        business = nil
        dashboard = nil
        phase = .signedOut
        WidgetCenter.shared.reloadAllTimelines()
    }

    func deleteAccount(password: String) async throws {
        struct R: Decodable { var ok: Bool }
        let _: R = try await call { try await $0.send("DELETE", "business/me", body: ["password": password]) }
        clear()
    }

    /// Exécute un appel ; une session expirée ramène à l'écran d'accueil.
    func call<T>(_ work: (APIClient) async throws -> T) async throws -> T {
        do {
            return try await work(api)
        } catch let error as APIError where error.isUnauthorized {
            clear()
            throw error
        }
    }
}
