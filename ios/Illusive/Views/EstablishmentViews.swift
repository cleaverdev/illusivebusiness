import SwiftUI

/// Coordonnées de l'établissement, lien d'inscription, ajout d'un établissement.
struct EstablishmentEditView: View {
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var address = ""
    @State private var city = ""
    @State private var phone = ""
    @State private var busy = false
    @State private var error: String?
    @State private var notice: String?
    @State private var confirmReset = false
    @State private var adding = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Panel(title: "Coordonnées") {
                    VStack(spacing: 12) {
                        FormField(label: "Nom") { TextField("", text: $name).textContentType(.organizationName) }
                        FormField(label: "Adresse") { TextField("", text: $address, prompt: Text("12 rue de la Paix")).textContentType(.streetAddressLine1) }
                        FormField(label: "Ville") { TextField("", text: $city).textContentType(.addressCity) }
                        FormField(label: "Téléphone") { TextField("", text: $phone).keyboardType(.phonePad).textContentType(.telephoneNumber) }
                    }
                    Text("Le nom apparaît sur les cartes de vos clients, qui se mettent à jour.").font(.caption).foregroundStyle(Color.inkMuted)
                }
                if let notice { Label(notice, systemImage: "checkmark.circle.fill").font(.subheadline).foregroundStyle(Color.ink) }
                ErrorText(message: error)
                Button {
                    Task { await save() }
                } label: {
                    if busy { ProgressView().tint(Color.cream) } else { Text("Enregistrer") }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(busy || name.trimmingCharacters(in: .whitespaces).count < 2)

                NavigationLink { NearbyView() } label: {
                    HStack(spacing: 12) {
                        Image(systemName: "location.fill").font(.headline).foregroundStyle(Color.brandRed)
                            .frame(width: 40, height: 40).background(Color.redTint, in: .circle)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Rappel de proximité").font(.headline).foregroundStyle(Color.ink)
                            Text(session.business?.establishment.nearbyMessage.map { "Activé · « \($0) »" } ?? "Un message sur l'iPhone de vos clients quand ils passent devant.")
                                .font(.caption).foregroundStyle(Color.inkMuted).lineLimit(2).multilineTextAlignment(.leading)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Color.inkMuted)
                    }
                    .padding(14)
                    .background(Color.panel, in: .rect(cornerRadius: 14))
                    .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.rule, lineWidth: 1))
                }
                .buttonStyle(PressScale())

                Panel(title: "Lien d'inscription") {
                    Text("Code actuel : \(session.business?.establishment.joinCode ?? "")").font(.subheadline.monospaced().weight(.semibold)).foregroundStyle(Color.ink)
                    Text("Si votre affiche ou votre lien circule là où il ne devrait pas, créez-en un nouveau. L'ancien cessera de fonctionner : pensez à réimprimer l'affiche.")
                        .font(.footnote).foregroundStyle(Color.inkMuted)
                    Button("Créer un nouveau lien") { confirmReset = true }
                        .font(.subheadline.weight(.semibold)).tint(Color.redDeep)
                }
                if session.business?.role == "owner" {
                    Button { adding = true } label: { Label("Ajouter un établissement", systemImage: "plus.circle") }
                        .buttonStyle(SecondaryButtonStyle())
                        .disabled(session.business?.canOperate == false)
                }
            }
            .padding(20)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.cream)
        .navigationTitle("Établissement")
        .onAppear {
            guard let e = session.business?.establishment else { return }
            name = e.name
            address = e.address ?? ""
            city = e.city ?? ""
            phone = e.phone ?? ""
        }
        .confirmationDialog("Créer un nouveau lien d'inscription ?", isPresented: $confirmReset, titleVisibility: .visible) {
            Button("Créer un nouveau lien", role: .destructive) { Task { await resetCode() } }
        } message: {
            Text("L'ancien lien et l'ancienne affiche ne fonctionneront plus. Les clients déjà inscrits gardent leur carte.")
        }
        .sheet(isPresented: $adding) { AddEstablishmentSheet() }
    }

    private func save() async {
        busy = true
        error = nil
        notice = nil
        defer { busy = false }
        struct R: Decodable { var ok: Bool }
        do {
            let _: R = try await session.call {
                try await $0.send("PATCH", "business/establishment", body: ["name": name, "address": address, "city": city, "phone": phone])
            }
            await session.loadBusiness()
            Haptics.success()
            notice = "Établissement enregistré."
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func resetCode() async {
        struct R: Decodable { var joinCode: String }
        do {
            let _: R = try await session.call { try await $0.send("POST", "business/establishment/join-code") }
            await session.loadBusiness()
            notice = "Nouveau lien créé. Réimprimez votre affiche."
        } catch {
            self.error = error.localizedDescription
        }
    }
}

private struct AddEstablishmentSheet: View {
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var city = ""
    @State private var busy = false
    @State private var error: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Nouvel établissement").font(.display(32)).foregroundStyle(Color.ink)
                    Text("Il a ses propres cartes, ses clients et son QR de comptoir. Vous passez de l'un à l'autre dans Réglages.")
                        .font(.subheadline).foregroundStyle(Color.inkMuted)
                    FormField(label: "Nom") { TextField("", text: $name) }
                    FormField(label: "Ville") { TextField("", text: $city) }
                    ErrorText(message: error)
                    Button {
                        Task { await add() }
                    } label: {
                        if busy { ProgressView().tint(Color.cream) } else { Text("Créer l'établissement") }
                    }
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(busy || name.trimmingCharacters(in: .whitespaces).count < 2)
                }
                .padding(24)
            }
            .background(Color.cream)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Annuler") { dismiss() } } }
        }
    }

    private func add() async {
        busy = true
        defer { busy = false }
        struct R: Decodable { var id: String }
        do {
            let r: R = try await session.call { try await $0.send("POST", "business/establishments", body: ["name": name, "city": city]) }
            await session.choose(establishment: r.id)
            Haptics.success()
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

/// Affiche du comptoir, générée sur l'iPhone : à partager, imprimer ou enregistrer en photo.
struct PosterView: View {
    @Environment(Session.self) private var session
    @State private var image: Image?
    @State private var uiImage: UIImage?

    var body: some View {
        ScrollView {
            VStack(spacing: 18) {
                if let b = session.business {
                    PosterSheet(name: b.establishment.name, url: b.establishment.joinUrl)
                        .frame(width: 320, height: 452)
                        .clipShape(.rect(cornerRadius: 6))
                        .shadow(color: .black.opacity(0.15), radius: 16, y: 8)
                    Text("Format A4. Posez-la au comptoir ou en vitrine : vos clients scannent avec l'appareil photo, sans app à installer.")
                        .font(.footnote).foregroundStyle(Color.inkMuted).multilineTextAlignment(.center)
                    if let image, let uiImage {
                        HStack(spacing: 10) {
                            ShareLink(item: image, preview: SharePreview("Affiche \(b.establishment.name)", image: image)) {
                                Label("Partager", systemImage: "square.and.arrow.up")
                            }
                            .buttonStyle(PrimaryButtonStyle())
                            Button { print(uiImage, name: b.establishment.name) } label: { Label("Imprimer", systemImage: "printer") }
                                .buttonStyle(SecondaryButtonStyle())
                        }
                    }
                }
            }
            .padding(20)
        }
        .background(Color.cream)
        .navigationTitle("Affiche")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: session.business?.establishment.joinCode) { render() }
    }

    @MainActor private func render() {
        guard let b = session.business else { return }
        let renderer = ImageRenderer(content: PosterSheet(name: b.establishment.name, url: b.establishment.joinUrl).frame(width: 595, height: 842))
        renderer.scale = 3
        if let ui = renderer.uiImage {
            uiImage = ui
            image = Image(uiImage: ui)
        }
    }

    private func print(_ image: UIImage, name: String) {
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .photo
        info.jobName = "Affiche \(name)"
        let controller = UIPrintInteractionController.shared
        controller.printInfo = info
        controller.printingItem = image
        controller.present(animated: true)
    }
}

/// Contenu de l'affiche (même texte que l'affiche du site). Dimensionné en proportions A4.
private struct PosterSheet: View {
    var name: String
    var url: URL

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            VStack(spacing: w * 0.045) {
                VStack(spacing: w * 0.02) {
                    Text(name.uppercased())
                        .font(.system(size: w * 0.035, weight: .heavy)).tracking(w * 0.004)
                        .foregroundStyle(Color.brandRed)
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Text("Votre carte de fidélité, dans votre téléphone.")
                        .font(.system(size: w * 0.075, weight: .heavy, design: .default).width(.compressed))
                        .foregroundStyle(Color.ink)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let qr = QRCode.image(url.absoluteString) {
                    Image(uiImage: qr).interpolation(.none).resizable().scaledToFit()
                        .frame(width: w * 0.48)
                        .padding(w * 0.025)
                        .background(.white, in: .rect(cornerRadius: w * 0.02))
                }
                VStack(alignment: .leading, spacing: w * 0.018) {
                    step(1, "Scannez ce QR code avec l'appareil photo.", w)
                    step(2, "Créez votre compte Illusive en 30 secondes.", w)
                    step(3, "Ajoutez la carte à Apple Wallet et présentez-la à chaque passage.", w)
                }
                Spacer(minLength: 0)
                HStack(spacing: w * 0.02) {
                    Image("Emblem").renderingMode(.template).resizable().scaledToFit().frame(height: w * 0.085)
                    Image("Wordmark").renderingMode(.template).resizable().scaledToFit().frame(height: w * 0.06)
                }
                .foregroundStyle(Color.brandRed)
            }
            .padding(w * 0.08)
            .frame(width: geo.size.width, height: geo.size.height)
            .background(Color.cream)
        }
    }

    private func step(_ n: Int, _ text: String, _ w: CGFloat) -> some View {
        HStack(alignment: .top, spacing: w * 0.025) {
            Text("\(n)")
                .font(.system(size: w * 0.032, weight: .heavy))
                .foregroundStyle(Color.cream)
                .frame(width: w * 0.055, height: w * 0.055)
                .background(Color.brandRed, in: .circle)
            Text(text).font(.system(size: w * 0.034, weight: .medium)).foregroundStyle(Color.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}
