import Foundation

struct Server {
    let origin: URL

    init?(_ address: String) {
        guard let url = URL(string: address.trimmingCharacters(in: .whitespacesAndNewlines)),
              url.host != nil, url.user == nil, url.password == nil,
              url.query == nil, url.fragment == nil, ["", "/"].contains(url.path),
              url.scheme == "https" || (url.scheme == "http" && Self.isPrivateLAN(url.host))
        else { return nil }
        origin = url
    }

    private static func isPrivateLAN(_ host: String?) -> Bool {
        guard let host else { return false }
        let parts = host.split(separator: ".", omittingEmptySubsequences: false)
        let bytes = parts.compactMap { UInt8($0) }
        guard parts.count == 4, bytes.count == 4,
              bytes.map({ String($0) }).joined(separator: ".") == host else { return false }
        return bytes[0] == 10 || (bytes[0] == 172 && (16...31).contains(bytes[1]))
            || (bytes[0] == 192 && bytes[1] == 168)
    }

    func accepts(_ url: URL) -> Bool {
        url.scheme == origin.scheme && url.host == origin.host && url.port == origin.port &&
        url.user == nil && url.password == nil
    }

    func stream(_ address: String) -> URL? {
        guard let url = URL(string: address), accepts(url),
              url.standardized.path.hasPrefix("/api/jellyfin/stream/"),
              url.fragment == nil else { return nil }
        return url
    }
}
