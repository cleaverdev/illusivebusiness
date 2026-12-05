import MapKit
import SwiftUI

/// Rappel de proximité : quand un client qui a la carte dans Apple Wallet passe à côté de l'établissement,
/// iPhone affiche la carte et ce message sur l'écran verrouillé. Aucune app n'est nécessaire côté client.
struct NearbyView: View {
    @Environment(Session.self) private var session
    @State private var enabled = false
    @State private var message = ""
    @State private var pin: CLLocationCoordinate2D?
    @State private var camera: MapCameraPosition = .automatic
    @State private var locating = false
    @State private var busy = false
    @State private var error: String?
    @State private var notice: String?
    @State private var loaded = false

    private let suggestions = [
        "Vous êtes tout près ! Passez nous voir.",
        "Une pause café ? On est juste à côté.",
        "Votre carte vous attend, à deux pas d'ici.",
    ]

    private var establishment: Establishment? { session.business?.establishment }
    private var canSave: Bool { !busy && (!enabled || (message.trimmed.count >= 3 && pin != nil)) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Quand un client qui a votre carte dans Apple Wallet passe à proximité immédiate de votre établissement, son iPhone affiche votre carte et ce message sur l'écran verrouillé.")
                    .font(.subheadline).foregroundStyle(Color.inkMuted)

                Toggle(isOn: $enabled.animation(.snappy)) {
                    Text("Rappel de proximité").font(.headline).foregroundStyle(Color.ink)
                }
                .tint(Color.brandRed)
                .padding(16)
                .background(Color.panel, in: .rect(cornerRadius: 14))
                .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.rule, lineWidth: 1))

                if enabled {
                    Panel(title: "Message") {
                        FormField(label: "Ce que voit le client") {
                            TextField("", text: $message, prompt: Text("Vous êtes tout près ! Passez nous voir."), axis: .vertical)
                                .lineLimit(1...3)
                                .onChange(of: message) { _, v in if v.count > 80 { message = String(v.prefix(80)) } }
                        }
                        Text("\(message.count)/80").font(.caption2.monospacedDigit()).foregroundStyle(Color.inkMuted)
                            .frame(maxWidth: .infinity, alignment: .trailing)
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(suggestions, id: \.self) { s in Chip(title: s, on: message == s) { message = s } }
                            }
                        }
                    }

                    preview

                    Panel(title: "Emplacement") {
                        map
                        Text(pin == nil ? "Touchez « Localiser mon adresse » ou touchez la carte à l'endroit de votre entrée."
                                        : "Touchez la carte pour ajuster la position de votre entrée.")
                            .font(.caption).foregroundStyle(Color.inkMuted)
                        Button {
                            Task { await locate() }
                        } label: {
                            HStack(spacing: 6) {
                                if locating { ProgressView() } else { Image(systemName: "location.magnifyingglass") }
                                Text("Localiser mon adresse")
                            }
                        }
                        .font(.subheadline.weight(.semibold)).tint(Color.redDeep)
                        .disabled(locating || addressQuery.isEmpty)
                        if addressQuery.isEmpty {
                            Text("Renseignez d'abord l'adresse dans Établissement.").font(.caption).foregroundStyle(Color.redDeep)
                        }
                    }

                    Text("Le rayon est fixé par Apple : quelques pas autour de l'entrée. iPhone décide seul du moment de l'affichage, et le client peut désactiver ces suggestions dans ses réglages Wallet.")
                        .font(.footnote).foregroundStyle(Color.inkMuted)
                }

                if let notice { Label(notice, systemImage: "checkmark.circle.fill").font(.subheadline).foregroundStyle(Color.ink) }
                ErrorText(message: error)

                Button {
                    Task { await save() }
                } label: {
                    if busy { ProgressView().tint(Color.cream) } else { Text("Enregistrer") }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(!canSave)
            }
            .padding(20)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.cream)
        .navigationTitle("Rappel de proximité")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear(perform: load)
    }

    /// Aperçu de la notification sur l'écran verrouillé.
    private var preview: some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: "wallet.pass.fill")
                .font(.title3).foregroundStyle(.white)
                .frame(width: 38, height: 38)
                .background(Color.ink, in: .rect(cornerRadius: 9))
            VStack(alignment: .leading, spacing: 2) {
                HStack {
                    Text(establishment?.name ?? "").font(.subheadline.weight(.semibold)).lineLimit(1)
                    Spacer()
                    Text("maintenant").font(.caption).foregroundStyle(.secondary)
                }
                Text(message.trimmed.isEmpty ? "Votre message" : message.trimmed).font(.subheadline)
                    .foregroundStyle(message.trimmed.isEmpty ? .secondary : .primary)
            }
        }
        .foregroundStyle(Color.ink)
        .padding(14)
        .background(.regularMaterial, in: .rect(cornerRadius: 22))
        .padding(14)
        .background(
            LinearGradient(colors: [Color.ink.opacity(0.85), Color.redDeep.opacity(0.85)], startPoint: .topLeading, endPoint: .bottomTrailing),
            in: .rect(cornerRadius: 18)
        )
        .overlay(alignment: .topLeading) {
            Text("APERÇU").font(.caption2.weight(.heavy)).tracking(1).foregroundStyle(Color.cream.opacity(0.8)).padding(8)
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Aperçu : \(establishment?.name ?? ""), \(message)")
    }

    private var map: some View {
        MapReader { proxy in
            Map(position: $camera) {
                if let pin {
                    Marker(establishment?.name ?? "", systemImage: "storefront.fill", coordinate: pin).tint(Color.brandRed)
                }
            }
            .mapStyle(.standard(pointsOfInterest: .excludingAll))
            .onTapGesture { point in
                if let c = proxy.convert(point, from: .local) {
                    Haptics.tap()
                    pin = c
                }
            }
        }
        .frame(height: 220)
        .clipShape(.rect(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(Color.rule, lineWidth: 1))
        .accessibilityLabel(pin == nil ? "Carte, aucun emplacement choisi" : "Carte, emplacement choisi")
    }

    private var addressQuery: String {
        [establishment?.address, establishment?.city].compactMap { $0?.trimmed }.filter { !$0.isEmpty }.joined(separator: ", ")
    }

    private func load() {
        guard !loaded, let e = establishment else { return }
        loaded = true
        enabled = e.nearbyMessage != nil
        message = e.nearbyMessage ?? suggestions[0]
        if let lat = e.latitude, let lng = e.longitude {
            let c = CLLocationCoordinate2D(latitude: lat, longitude: lng)
            pin = c
            camera = .region(MKCoordinateRegion(center: c, latitudinalMeters: 400, longitudinalMeters: 400))
        }
    }

    private func locate() async {
        locating = true
        defer { locating = false }
        let request = MKLocalSearch.Request()
        request.naturalLanguageQuery = addressQuery
        do {
            let response = try await MKLocalSearch(request: request).start()
            guard let item = response.mapItems.first else { throw CocoaError(.featureUnsupported) }
            let c: CLLocationCoordinate2D
            if #available(iOS 26, *) { c = item.location.coordinate } else { c = item.placemark.coordinate }
            error = nil
            pin = c
            withAnimation { camera = .region(MKCoordinateRegion(center: c, latitudinalMeters: 400, longitudinalMeters: 400)) }
        } catch {
            self.error = "Adresse introuvable. Touchez la carte à l'endroit de votre établissement."
        }
    }

    private func save() async {
        busy = true
        error = nil
        notice = nil
        defer { busy = false }
        var payload: [String: Any] = ["enabled": enabled, "message": message.trimmed]
        if let pin { payload["latitude"] = pin.latitude; payload["longitude"] = pin.longitude }
        struct R: Decodable { var ok: Bool }
        do {
            let _: R = try await session.call { try await $0.send("PUT", "business/establishment/nearby", body: payload) }
            await session.loadBusiness()
            Haptics.success()
            notice = enabled ? "Rappel activé. Les cartes de vos clients se mettent à jour." : "Rappel désactivé."
        } catch {
            self.error = error.localizedDescription
        }
    }
}
