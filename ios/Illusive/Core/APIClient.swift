import Foundation

struct APIError: LocalizedError, Equatable {
    var message: String
    var status: Int
    var errorDescription: String? { message }
    var isUnauthorized: Bool { status == 401 }
}

/// Client de l'API Illusive (/api/app/v1). Les messages d'erreur viennent du serveur, en français.
struct APIClient {
    var token: String?
    var establishmentId: String?

    private static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        let withFraction = ISO8601DateFormatter()
        withFraction.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let plain = ISO8601DateFormatter()
        d.dateDecodingStrategy = .custom { decoder in
            let raw = try decoder.singleValueContainer().decode(String.self)
            if let date = withFraction.date(from: raw) ?? plain.date(from: raw) { return date }
            throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "Date illisible : \(raw)"))
        }
        return d
    }()

    func request(_ method: String, _ path: String, body: [String: Any]? = nil) async throws -> Data {
        try await perform(method, path) { req in
            if let body {
                req.setValue("application/json", forHTTPHeaderField: "content-type")
                req.httpBody = try JSONSerialization.data(withJSONObject: body)
            }
        }
    }

    /// Envoi d'une image (logo ou bannière de carte) en multipart, converti côté serveur.
    func upload<T: Decodable>(_ path: String, fields: [String: String], file: Data, filename: String, mimeType: String, as: T.Type = T.self) async throws -> T {
        let boundary = "illusive-\(UUID().uuidString)"
        var data = Data()
        for (key, value) in fields {
            data.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(key)\"\r\n\r\n\(value)\r\n".utf8))
        }
        data.append(Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"\(filename)\"\r\nContent-Type: \(mimeType)\r\n\r\n".utf8))
        data.append(file)
        data.append(Data("\r\n--\(boundary)--\r\n".utf8))
        let raw = try await perform("POST", path, timeout: 60) { req in
            req.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "content-type")
            req.httpBody = data
        }
        return try Self.decoder.decode(T.self, from: raw)
    }

    private func perform(_ method: String, _ path: String, timeout: TimeInterval = 20, configure: (inout URLRequest) throws -> Void) async throws -> Data {
        let parts = path.split(separator: "?", maxSplits: 1).map(String.init)
        var url = Config.baseURL.appending(path: "api/app/v1/\(parts[0])")
        if parts.count > 1, var c = URLComponents(url: url, resolvingAgainstBaseURL: false) {
            c.percentEncodedQuery = parts[1]
            url = c.url ?? url
        }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.timeoutInterval = timeout
        req.setValue("application/json", forHTTPHeaderField: "accept")
        if let token { req.setValue("Bearer \(token)", forHTTPHeaderField: "authorization") }
        if let establishmentId { req.setValue(establishmentId, forHTTPHeaderField: "x-establishment") }
        try configure(&req)
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await URLSession.shared.data(for: req)
        } catch {
            throw APIError(message: "Connexion impossible. Vérifiez votre accès à Internet.", status: 0)
        }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            let message = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error"] as? String
            throw APIError(message: message ?? "Le service est momentanément indisponible. Réessayez.", status: status)
        }
        return data
    }

    func get<T: Decodable>(_ path: String, as: T.Type = T.self) async throws -> T {
        try Self.decoder.decode(T.self, from: try await request("GET", path))
    }

    func send<T: Decodable>(_ method: String, _ path: String, body: [String: Any]? = nil, as: T.Type = T.self) async throws -> T {
        try Self.decoder.decode(T.self, from: try await request(method, path, body: body))
    }
}
