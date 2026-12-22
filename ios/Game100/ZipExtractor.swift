import Foundation
import zlib

enum ZipExtractor {
    enum ZipError: Error, LocalizedError {
        case invalid
        case unsafePath(String)
        case inflateFailed

        var errorDescription: String? {
            switch self {
            case .invalid: return "压缩包损坏"
            case .unsafePath(let path): return "非法路径 \(path)"
            case .inflateFailed: return "解压失败"
            }
        }
    }

    static func unzip(_ data: Data, to dest: URL) throws {
        try FileManager.default.createDirectory(at: dest, withIntermediateDirectories: true)
        let destPath = dest.standardizedFileURL.path
        let entries = try centralDirectory(data)
        for entry in entries {
            let name = entry.name
            if name.hasSuffix("/") { continue }
            if name.contains("..") { throw ZipError.unsafePath(name) }
            let outURL = dest.appendingPathComponent(name)
            let standardized = outURL.standardizedFileURL.path
            guard standardized.hasPrefix(destPath + "/") || standardized == destPath else {
                throw ZipError.unsafePath(name)
            }
            try FileManager.default.createDirectory(at: outURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            let payload = try extract(entry, from: data)
            try payload.write(to: outURL, options: .atomic)
        }
    }

    private struct Entry {
        var name: String
        var method: UInt16
        var compressedSize: Int
        var uncompressedSize: Int
        var localHeaderOffset: Int
    }

    private static func centralDirectory(_ data: Data) throws -> [Entry] {
        guard data.count > 22 else { throw ZipError.invalid }
        var eocd = -1
        let minEOCD = max(0, data.count - 22 - 65535)
        var i = data.count - 22
        while i >= minEOCD {
            if data.u32(i) == 0x06054b50 {
                eocd = i
                break
            }
            i -= 1
        }
        guard eocd >= 0 else { throw ZipError.invalid }
        let count = Int(data.u16(eocd + 10))
        var offset = Int(data.u32(eocd + 16))
        var entries: [Entry] = []
        entries.reserveCapacity(count)
        for _ in 0..<count {
            guard offset + 46 <= data.count, data.u32(offset) == 0x02014b50 else { throw ZipError.invalid }
            let method = data.u16(offset + 10)
            let compressed = Int(data.u32(offset + 20))
            let uncompressed = Int(data.u32(offset + 24))
            let nameLen = Int(data.u16(offset + 28))
            let extraLen = Int(data.u16(offset + 30))
            let commentLen = Int(data.u16(offset + 32))
            let local = Int(data.u32(offset + 42))
            let nameStart = offset + 46
            guard nameStart + nameLen <= data.count else { throw ZipError.invalid }
            let name = String(data: data.subdata(in: nameStart..<(nameStart + nameLen)), encoding: .utf8) ?? ""
            entries.append(Entry(
                name: name,
                method: method,
                compressedSize: compressed,
                uncompressedSize: uncompressed,
                localHeaderOffset: local
            ))
            offset = nameStart + nameLen + extraLen + commentLen
        }
        return entries
    }

    private static func extract(_ entry: Entry, from data: Data) throws -> Data {
        let local = entry.localHeaderOffset
        guard local + 30 <= data.count, data.u32(local) == 0x04034b50 else { throw ZipError.invalid }
        let nameLen = Int(data.u16(local + 26))
        let extraLen = Int(data.u16(local + 28))
        let start = local + 30 + nameLen + extraLen
        let end = start + entry.compressedSize
        guard end <= data.count else { throw ZipError.invalid }
        let compressed = data.subdata(in: start..<end)
        switch entry.method {
        case 0:
            return compressed
        case 8:
            return try inflateRaw(compressed, expected: entry.uncompressedSize)
        default:
            throw ZipError.invalid
        }
    }

    private static func inflateRaw(_ data: Data, expected: Int) throws -> Data {
        if data.isEmpty { return Data() }
        var stream = z_stream()
        var status = inflateInit2_(&stream, -MAX_WBITS, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size))
        guard status == Z_OK else { throw ZipError.inflateFailed }
        defer { inflateEnd(&stream) }

        var output = Data(count: max(expected, data.count * 2, 64))
        try data.withUnsafeBytes { src in
            guard let srcPtr = src.bindMemory(to: Bytef.self).baseAddress else { throw ZipError.inflateFailed }
            stream.next_in = UnsafeMutablePointer(mutating: srcPtr)
            stream.avail_in = uInt(data.count)
            var finished = false
            while !finished {
                if Int(stream.total_out) >= output.count {
                    output.count += max(expected, 64 * 1024)
                }
                let produced = Int(stream.total_out)
                let capacity = output.count
                status = output.withUnsafeMutableBytes { dst in
                    guard let dstPtr = dst.bindMemory(to: Bytef.self).baseAddress else { return Z_DATA_ERROR }
                    stream.next_out = dstPtr.advanced(by: produced)
                    stream.avail_out = uInt(capacity - produced)
                    return inflate(&stream, Z_NO_FLUSH)
                }
                if status == Z_STREAM_END {
                    finished = true
                } else if status != Z_OK {
                    throw ZipError.inflateFailed
                }
            }
        }
        output.count = Int(stream.total_out)
        return output
    }
}

private extension Data {
    func u16(_ offset: Int) -> UInt16 {
        UInt16(self[offset]) | (UInt16(self[offset + 1]) << 8)
    }

    func u32(_ offset: Int) -> UInt32 {
        UInt32(self[offset])
            | (UInt32(self[offset + 1]) << 8)
            | (UInt32(self[offset + 2]) << 16)
            | (UInt32(self[offset + 3]) << 24)
    }
}
