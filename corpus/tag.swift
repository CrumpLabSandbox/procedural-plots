import Foundation
import NaturalLanguage
let a = CommandLine.arguments
let data = try! String(contentsOfFile: a[1], encoding: .utf8)
FileManager.default.createFile(atPath: a[2], contents: nil)
let out = FileHandle(forWritingAtPath: a[2])!
let tagger = NLTagger(tagSchemes: [.lexicalClass, .lemma])
for line in data.split(separator: "\n") {
  autoreleasepool {
    let p = line.split(separator: "\t", maxSplits: 1); let text = String(p[1])
    tagger.string = text; tagger.setLanguage(.english, range: text.startIndex..<text.endIndex)
    var r: [String] = []
    tagger.enumerateTags(in: text.startIndex..<text.endIndex, unit: .word, scheme: .lexicalClass, options: [.omitPunctuation, .omitWhitespace]) { t, range in
      let lem = tagger.tag(at: range.lowerBound, unit: .word, scheme: .lemma).0?.rawValue ?? ""
      r.append("\(text[range])|\(lem)|\(t?.rawValue ?? "")"); return true }
    out.write("\(p[0])\t\(r.joined(separator: " "))\n".data(using: .utf8)!)
  }
}
