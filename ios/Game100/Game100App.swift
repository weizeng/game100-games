import SwiftUI

@main
struct Game100App: App {
    @StateObject private var catalog = CatalogStore.shared
    @StateObject private var user = UserStore.shared

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(catalog)
                .environmentObject(user)
                .preferredColorScheme(.dark)
                .onAppear { catalog.bootstrap() }
        }
    }
}
