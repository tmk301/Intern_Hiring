import type { TFunction } from "i18next";

const isVietnamese = (lang?: string): boolean =>
  !lang || lang.toLowerCase().startsWith("vi");

export function localizeHeadlineRole(
  headlineRole: string | null | undefined,
  t: TFunction,
): string {
  const trimmed = headlineRole?.trim();
  if (!trimmed) {
    return t("blindPassport.defaultHeadlineRole");
  }
  const lower = trimmed.toLowerCase();
  if (lower === "internship candidate" || lower === "candidate") {
    return t("blindPassport.defaultHeadlineRole");
  }
  return trimmed;
}

export function localizeProofBlindTitle(
  blindTitle: string | null | undefined,
  lang?: string,
): string {
  if (!blindTitle) return "";
  if (!isVietnamese(lang)) return blindTitle;

  const repoMatch = /^Verified Repository Architecture \((.+)\)$/i.exec(blindTitle.trim());
  if (repoMatch) {
    return `Kiến trúc kho mã nguồn xác thực (${repoMatch[1]})`;
  }
  const codeMatch = /^Verified Code Module \((.+)\)$/i.exec(blindTitle.trim());
  if (codeMatch) {
    return `Đoạn mã nguồn xác thực (${codeMatch[1]})`;
  }
  if (/^Verified Case Study & Domain Portfolio$/i.test(blindTitle.trim())) {
    return "Bài phân tích tình huống & Hồ sơ chuyên môn xác thực";
  }
  return blindTitle;
}

export function localizeArchitectureDigest(
  digest: string | null | undefined,
  lang?: string,
): string {
  if (!digest) return "";
  if (!isVietnamese(lang)) return digest;

  return digest
    .replace(/^## Anonymous Repository Architecture Digest$/gm, "## Tóm tắt kiến trúc kho mã nguồn ẩn danh")
    .replace(/^## Anonymous Code Module Digest$/gm, "## Tóm tắt đoạn mã nguồn ẩn danh")
    .replace(/^## Anonymous Case Study Digest$/gm, "## Tóm tắt bài phân tích tình huống ẩn danh")
    .replace(/^- \*\*Primary Stack:\*\*/gm, "- **Công nghệ chính:**")
    .replace(/^- \*\*Language \/ Stack:\*\*/gm, "- **Ngôn ngữ / Công nghệ:**")
    .replace(/^- \*\*Domain Focus:\*\*/gm, "- **Lĩnh vực chuyên môn:**")
    .replace(/^- \*\*Indexed Source Files:\*\*/gm, "- **Tệp mã nguồn ghi nhận:**")
    .replace(/\(Deep-inspected:\s*(\d+)\s*core files\)/g, "(Phân tích chuyên sâu: $1 tệp cốt lõi)")
    .replace(/^- \*\*Project Scope:\*\*/gm, "- **Phạm vi dự án:**")
    .replace(/^- \*\*Code Volume:\*\*/gm, "- **Quy mô mã nguồn:**")
    .replace(/(\d+)\s*lines\s*\((\d+)\s*chars\)/g, "$1 dòng ($2 ký tự)")
    .replace(/^- \*\*Document Length:\*\*\s*(\d+)\s*chars$/gm, "- **Độ dài tài liệu:** $1 ký tự")
    .replace(/^- \*\*Key Symbols Detected:\*\*/gm, "- **Thành phần chính phát hiện:**")
    .replace(/^- \*\*Key Themes:\*\*/gm, "- **Chủ đề trọng tâm:**")
    .replace(/^### Inspected Core Modules$/gm, "### Các tệp cốt lõi đã phân tích")
    .replace(/^### Architectural Layers Detected$/gm, "### Các tầng kiến trúc phát hiện")
    .replace(/^- API \/ Controller Layer \((\d+)\)$/gm, "- Tầng API / Điều phối ($1)")
    .replace(/^- Business Logic \/ Service Layer \((\d+)\)$/gm, "- Tầng nghiệp vụ / Xử lý ($1)")
    .replace(/^- Data Access & Schema Layer \((\d+)\)$/gm, "- Tầng truy xuất dữ liệu & Lược đồ ($1)")
    .replace(/^- Frontend UI \/ Hooks Layer \((\d+)\)$/gm, "- Tầng giao diện người dùng ($1)")
    .replace(/^- Documentation \((\d+)\)$/gm, "- Tài liệu dự án ($1)")
    .replace(/^- Core Application Module \((\d+)\)$/gm, "- Module ứng dụng cốt lõi ($1)");
}
