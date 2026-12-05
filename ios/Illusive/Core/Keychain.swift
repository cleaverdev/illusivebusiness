import Foundation
import Security

/// Le jeton de session vit dans le trousseau iOS, jamais dans les réglages en clair. Il est rangé dans un
/// groupe partagé avec le widget de l'écran d'accueil (mêmes signataire et équipe, rien d'autre n'y accède).
enum Keychain {
    private static let service = "fr.illusive.client.session"
    /// « 5X2Y9543GZ.fr.illusive.shared », lu dans Info.plist (préfixe de l'équipe Apple ajouté à la compilation).
    static let group = Bundle.main.object(forInfoDictionaryKey: "IllusiveKeychainGroup") as? String

    static func read() -> String? { read("token") }
    static func save(_ token: String) { save(token, as: "token") }
    static func delete() {
        delete("token")
        delete("establishment")
    }

    static func read(_ account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecReturnAttributes as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
              let attrs = item as? [String: Any], let data = attrs[kSecValueData as String] as? Data,
              let value = String(data: data, encoding: .utf8) else { return nil }
        // Jeton enregistré par une version précédente, hors du groupe partagé : on le range dans le groupe.
        if let group, attrs[kSecAttrAccessGroup as String] as? String != group { save(value, as: account) }
        return value
    }

    static func save(_ value: String, as account: String) {
        delete(account)
        var query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
            kSecValueData as String: Data(value.utf8),
        ]
        if let group { query[kSecAttrAccessGroup as String] = group }
        SecItemAdd(query as CFDictionary, nil)
    }

    static func delete(_ account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)
    }
}
