# Kế hoạch Triển khai Cấp Production: Automated Blind CV + 3-Minute AI Authenticity Check + Hiring Studio

Tài liệu này là **bản thiết kế kỹ thuật và kế hoạch thực thi độc lập (self-contained)** dành cho phiên làm việc mới (fresh session). Toàn bộ bối cảnh hai repository, hợp đồng API, thiết kế Flyway `V31`, kiến trúc chống gian lận AI, giao diện Hiring Studio thay thế form truyền thống, quy chuẩn Brand Book/i18n và danh mục tài khoản/API key miễn phí đều được chốt đầy đủ bên dưới.

---

## 1. Context Hand-off cho Fresh Session (Trạng thái hiện tại của 2 Repo)

### 1.1. Backend Repository (`d:\Users\Documents\GitHub\Intern_Hiring_Backend`)
- **Stack:** Java 25, Spring Boot 4.0.6, PostgreSQL (production), H2 in-memory (test profile với `;NON_KEYWORDS=VALUE`), Flyway, Spring Security, package gốc `com.internhiring.backend`.
- **Nhánh Git hiện tại:** `feat/blind-microtask-sla` (toàn bộ thay đổi V1 đang ở working tree chưa commit, đã kiểm chứng **`BUILD SUCCESSFUL` — 125/125 JUnit tests PASS**, 0 regression).
- **Những gì ĐÃ CÓ SẴN ở V1 (`V29` & `V30`) — bắt buộc giữ tương thích ngược 100%:**
  - **`V29__add_anti_ghosting_sla_and_reputation.sql`:** Anti-Ghosting SLA (`jobs.sla_days` trong `3..14` mặc định `7`, `jobs.blind_mode_enabled`, `companies` SLA metrics + `posting_blocked_by_sla`, Action Gate `HTTP 403` mã `SLA_POSTING_BLOCKED`, `SlaMetricsService`, `SlaMonitorSchedulerService`, `CategoryKey.REJECTION_REASONS` bắt buộc chọn 1–10 thẻ khi từ chối, Zero-Leak ẩn PII/CV trên `JobApplication` khi `is_blind = true && unmasked_at == null`, tự động mở khóa khi chuyển sang `SHORTLISTED`).
  - **`V30__create_blind_micro_task_tables.sql`:** `job_micro_tasks`, `micro_task_submissions`, `micro_task_snapshots`, `MicroTaskService`, `AuthenticityAnalyzer`, `GeminiDefenseQuestionGenerator` (`@Primary`, header `x-goog-api-key`, model mặc định `gemini-2.5-flash`, phòng vệ prompt injection + `FallbackDefenseQuestionGenerator`), `JobRepository` 4-tier SLA/Blind ranking, `RateLimitingFilter` (tier riêng `MICRO_TASK_SUBMIT`).
  - **Cơ chế lưu CV hiện có:** `User.cvList` (cột JSON `List<CvItem>`: `{ id, name, url, uploadedAt, isDefault }`), file PDF được Frontend tải lên Supabase Storage bucket `cv`.

### 1.2. Frontend Repository (`d:\Users\Documents\GitHub\Intern_Hiring`)
- **Stack:** React 18, TypeScript, Vite 5, TailwindCSS, Radix UI / shadcn, `@tanstack/react-query`, `react-i18next`.
- **Thư viện UI cao cấp ĐÃ CÀI SẴN trong `package.json` (tận dụng trực tiếp, không cần cài thêm):**
  - `react-resizable-panels` (`^2.1.9`) — bố cục chia khung kéo giãn cho Hiring Studio & Workstation.
  - `@radix-ui/react-slider` (`^1.3.5`) — thanh trượt cam kết SLA & thanh tua lại tiến trình.
  - `cmdk` (`^1.1.1`) — menu lệnh `/` (slash blocks) cho trình soạn thảo tin.
  - `recharts` (`^2.15.4`) — biểu đồ nhịp gõ, điểm xác thực và phân rã kỹ năng.
  - `framer-motion` (`^12.23.22`), `lucide-react` (`^0.462.0` — tránh dùng icon mới không có ở v0.462 như `CloudCheck`).
- **Nhánh Git hiện tại:** `feat/blind-microtask-sla` (V1 đã pass `check:i18n`, `tsc --noEmit`, `eslint`, `vite build`). **LƯU Ý:** File `docs/rule.md` có sửa cục bộ từ trước — tuyệt đối giữ nguyên, không revert.
- **Quy chuẩn BẮT BUỘC đọc và tuân thủ trước khi sửa bất kỳ file Frontend nào:**
  - `docs/rule.md`: **0 chuỗi UI hardcode**, 100% đi qua `useTranslation()`, cập nhật đồng bộ tuyệt đối `src/locales/vi.json` và `src/locales/en.json` (`en.json` không được chứa bất kỳ ký tự tiếng Việt có dấu nào, khớp 100% biến `{{...}}`), bắt buộc pass `npm run check:i18n`.
  - `docs/INTERNHIRING_BRAND_BOOK.md`:
    - Màu chính: Brand Blue `#2463EB` / `#0F3EA3`.
    - Màu nhấn: Brand Yellow `#E7B008` **CHỈ đi kèm chữ tối `#252D37` (TUYỆT ĐỐI KHÔNG dùng chữ trắng trên nền vàng)**.
    - **CẤM màu tím / indigo AI** (`purple-*`, `violet-*`, `indigo-*`) trên mọi component mới.
    - Mọi nhãn trạng thái bắt buộc kết hợp **Icon + Chữ** (không chỉ dùng màu sắc).
    - **CẤM `dangerouslySetInnerHTML`** (dùng `SafeMarkdownPreview` thuần React đã có sẵn tại `src/features/microtask/MicroTaskEditorPanel.tsx`).

---

## 2. Danh mục API Key, Tài khoản & Cấu hình Người dùng Cần Cung Cấp (100% Miễn Phí — 0 VNĐ)

| STT | Dịch vụ / Thư viện | Mức độ | Cách đăng ký / Cấu hình (0 VNĐ, không cần thẻ tín dụng) | Biến môi trường trong `.env` Backend | Khi để trống / Mất mạng lúc bảo vệ đồ án |
| :-: | --- | :---: | --- | --- | --- |
| **1** | **Google AI Studio (Gemini API)** | **Bắt buộc để chạy AI thật** | Đăng nhập Gmail tại https://aistudio.google.com/apikey → bấm **Create API key** (gói *Free of charge*). Dùng model `gemini-2.5-flash`. | `GEMINI_ENABLED=true`<br>`GEMINI_API_KEY=AIzaSy...` | Tự động chuyển sang `DeterministicCvSectionParser` + `StructuralVivaFallback` (0 lỗi `500`, luôn chạy mượt khi demo hội đồng). |
| **2** | **GitHub Personal Access Token** | **Khuyến nghị mạnh cho Đề tài 2** | Vào https://github.com/settings/personal-access-tokens/new → chọn *Repository access: Public Repositories (read-only)* (không cấp quyền ghi) → bấm **Generate token**. | `GITHUB_API_TOKEN=github_pat_...` | Không có token vẫn chạy được qua GitHub Public API nhưng chỉ giới hạn **60 req/giờ theo IP** (mạng Wifi trường dùng chung IP dễ chạm trần). Có token miễn phí nâng lên **5.000 req/giờ**. |
| **3** | **Supabase Storage Bucket `cv`** | **Đã có sẵn — chỉ kiểm tra lại** | Dự án đã nối `SUPABASE_PROJECT_ID`, `SUPABASE_ANON`, `SUPABASE_SERVICE_ROLE` và bucket `cv` trong `Profile.tsx`. Giữ nguyên bucket `cv` ở chế độ đọc public URL. | Giữ nguyên `.env` hiện có | Backend hỗ trợ song song cả đọc từ `cvId` đã lưu trên Supabase lẫn nhận trực tiếp file PDF (`MultipartFile` <= 5MB). |
| **4** | **Apache PDFBox 3 (`pdfbox:3.0.3`)** | **Tự động (0 cần tài khoản)** | Khai báo trực tiếp trong `build.gradle`, chạy offline 100% trên JVM. | *Không cần* | Hoạt động offline 100%. |

---

## 3. Tầm nhìn Sản phẩm & Các Quyết định Kiến trúc đã Chốt

### 3.1. Kiến trúc 3 Trụ cột Cấp Production (Tổ hợp Đề tài 1 + Đề tài 2 + Hiring Studio trên nền SLA)

```mermaid
flowchart TD
  subgraph Candidate["Ứng viên (Thiết lập 1 lần tại /blind-passport — 1-Click Apply nhiều Job)"]
    P1["Chọn PDF CV có sẵn hoặc tải PDF mới"] --> P2["Đề tài 1: PDFBox + 2-Layer CvBiasScrubber + Gemini JSON"]
    P2 --> P3["Standardized Blind CV + Màn hình đối chiếu định kiến đã khử"]
    V1["Nộp Sản phẩm thật: GitHub Repo / Code / Case Study PDF-MD"] --> V2["Đề tài 2: Zero-Leak Proxy Analyzer"]
    V2 --> V3["Phòng Vấn đáp 3 lượt x 60s (Desktop Fullscreen + Keystroke Rhythm)"]
    V3 --> V4["Chứng chỉ Verified Work Proof (0..100 + 3 trục đánh giá)"]
  end

  subgraph Recruiter["Nhà tuyển dụng (Hiring Studio & Blind Assessment Cockpit)"]
    S1["Hiring Studio (/recruiter/studio): AI Brief + Slash Blocks + Live Preview"] --> S2["Chọn Chiến lược Sàng lọc & Cam kết SLA 3-14 ngày"]
    P3 & V4 -->|1-Click Blind Apply| C1["Blind Assessment Cockpit (0% PII, 0% PDF gốc, 0% Link GitHub gốc)"]
    C1 -->|SHORTLISTED| C2["Mở khóa PDF CV gốc + Link GitHub thật + Email/SĐT"]
    C1 -->|REJECTED| C3["Bắt buộc chọn 1-10 Thẻ lý do từ chối chuẩn hóa"]
  end
```

### 3.2. Các quyết định cốt lõi đã thống nhất qua `/grill-me`
1. **Đề tài 1 — Automated Blind CV ("Tẩy trắng" định kiến trên PDF CV, 0 ma sát):**
   - Ứng viên vẫn tải PDF CV bình thường (hoặc chọn từ `User.cvList`).
   - Backend chạy `Apache PDFBox 3` + **2 lớp `CvBiasScrubber` (trước và sau LLM)** để khử sạch cả PII trực tiếp (họ tên có dấu/không dấu, email, SĐT, ngày sinh, tuổi, giới tính) lẫn rò rỉ gián tiếp (tên trường ĐH/CĐ & viết tắt như `HCMUT`, `HUST`, `UIT`, `FPT`, `RMIT`, `NEU`, `FTU`..., điểm `GPA/CGPA/Xếp loại`, CLB/học bổng gắn tên trường, URL cá nhân `github.com/...`, `linkedin.com/...`, `facebook.com/...`).
   - Xuất ra **Standardized Blind Profile** đồng nhất kèm báo cáo trực quan **Đối chiếu định kiến đã khử** cho ứng viên và hội đồng chấm đồ án kiểm chứng.
2. **Đề tài 2 — 3-Minute AI Authenticity Check ("Làm thật hiểu thật" — Kháng AI & Không thể lộ đề):**
   - Hỗ trợ đa ngành qua 3 nguồn sản phẩm thật: `GITHUB_REPO` (khối IT), `CODE_SNIPPET` (module mã nguồn riêng), `CASE_STUDY_DOC` (file PDF/Markdown bài viết, chiến dịch Marketing, phân tích BA cho khối phi kỹ thuật).
   - Môi trường làm bài **100% Web Zero-Install** (không dùng SEB hay app thứ 3), yêu cầu **Desktop `Fullscreen API`** (ghi nhận thoát toàn màn hình/chuyển tab), **0 thu âm giọng nói** để bảo toàn ẩn danh giới tính/vùng miền ở Vòng 1.
   - **3 lượt câu hỏi xoáy thích ứng × 60 giây** (`ARCHITECTURAL_DECISION` -> `EDGE_CASE_FAILURE` thích ứng theo câu trả lời 1 -> `IMPLEMENTATION_PINPOINT`) kết hợp đo **vân tay nhịp gõ nhận thức** (`firstKeyLatencyMs`, `monotonicTypingRatio` phát hiện hành vi chờ điện thoại chụp AI rồi chép thẳng một mạch không sửa xóa, `pasteChars`, `tabSwitches`, `fullscreenExits`).
   - **Zero-Leak Repo Proxy:** Link GitHub gốc, tên `owner`, handle trong commit/README bị ẩn hoàn toàn ở Vòng 1; HR chỉ thấy `AnonymousArchitectureDigest` + Biên bản 3 câu vấn đáp cho tới khi bấm `SHORTLISTED`.
   - Chứng chỉ **Verified Work Proof** được lưu trên hồ sơ để ứng viên dùng **1-Click Blind Apply** cho nhiều tin tuyển dụng (xóa bỏ hoàn toàn ma sát kép).
3. **Thay thế hoàn toàn Form tạo tin 24 ô bằng Full-Screen `Hiring Studio` (`/recruiter/studio`) & `Blind Assessment Cockpit`:**
   - Hỗ trợ 4 chế độ sàng lọc (`BlindScreeningMode`): `BLIND_CV_WITH_VIVA` *(Mặc định khuyên dùng)*, `BLIND_CV_ONLY`, `MICRO_TASK` *(giữ nguyên V1 cho công ty ngành đặc thù hoặc ứng viên chưa có sản phẩm)*, và `STANDARD_CV`.
4. **Chốt chặn Bảo mật Bắt buộc:**
   - **Anti-SSRF:** Không bao giờ tải URL tùy ý từ client (CV chỉ chấp nhận `MultipartFile` hoặc `cvId` thuộc chính user với host khớp Supabase Storage; GitHub chỉ tách `{owner}/{repo}` bằng regex chặt gọi thẳng `https://api.github.com/repos/{owner}/{repo}/...`).
   - **Prompt-Injection Guard:** Sanitize delimiter tags (`<cv_content>`, `<artifact_context>`, `<candidate_answer>`) trước khi gửi Gemini; luôn hậu kiểm đầu ra LLM bằng `CvBiasScrubber`.
5. **Chủ động KHÔNG làm ở GĐ1 (Out of Scope):**
   - Không bắt ứng viên cài SEB hay phần mềm desktop ngoài.
   - Không ghi âm giọng nói hoặc bật Webcam gửi cho HR.
   - Không dựng cụm Docker/Firecracker Sandbox biên dịch code nặng hay tích hợp eKYC CCCD/SMS trả phí.

---

## 4. Thiết kế Database Chi tiết — Flyway `V31__create_blind_cv_and_work_authenticity_tables.sql`

```sql
-- 1. Mở rộng bảng jobs hỗ trợ 4 chế độ sàng lọc và thẻ trọng tâm đánh giá từ Hiring Studio
ALTER TABLE jobs
    ADD COLUMN blind_screening_mode VARCHAR(32) NOT NULL DEFAULT 'STANDARD_CV',
    ADD COLUMN evaluation_focus_tags TEXT;

UPDATE jobs
SET blind_screening_mode = 'MICRO_TASK'
WHERE blind_mode_enabled = TRUE;

ALTER TABLE jobs
    ADD CONSTRAINT chk_jobs_blind_screening_mode
        CHECK (blind_screening_mode IN ('STANDARD_CV', 'BLIND_CV_ONLY', 'BLIND_CV_WITH_VIVA', 'MICRO_TASK'));

-- 2. Bảng lưu bản Blind CV đã khử định kiến của ứng viên (Đề tài 1)
CREATE TABLE candidate_blind_cvs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_cv_id VARCHAR(100),
    source_cv_url TEXT,
    source_file_name VARCHAR(255),
    headline_role VARCHAR(200),
    summary_blind TEXT,
    skills_json TEXT,
    projects_json TEXT,
    experience_json TEXT,
    achievements_json TEXT,
    spoken_languages_json TEXT,
    redacted_items_json TEXT,
    redacted_count INTEGER NOT NULL DEFAULT 0,
    extraction_source VARCHAR(30) NOT NULL DEFAULT 'DETERMINISTIC_PARSER',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_candidate_blind_cvs_user_active
    ON candidate_blind_cvs (user_id, is_active);

-- 3. Bảng lưu phiên & chứng chỉ Xác thực "Làm thật hiểu thật" 3 phút (Đề tài 2)
CREATE TABLE work_authenticity_proofs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    artifact_type VARCHAR(30) NOT NULL,
    original_url TEXT,
    original_title VARCHAR(255),
    blind_title VARCHAR(255) NOT NULL,
    tech_stack_json TEXT,
    anonymous_architecture_digest TEXT,
    analyzed_context_internal TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'IN_VIVA',
    current_turn INTEGER NOT NULL DEFAULT 1,
    turn_deadline_at TIMESTAMP,
    total_paste_events INTEGER NOT NULL DEFAULT 0,
    max_paste_chars INTEGER NOT NULL DEFAULT 0,
    total_tab_switches INTEGER NOT NULL DEFAULT 0,
    fullscreen_exit_count INTEGER NOT NULL DEFAULT 0,
    avg_first_key_latency_ms BIGINT,
    authenticity_score INTEGER,
    verdict VARCHAR(30),
    score_breakdown_json TEXT,
    authenticity_flags_json TEXT,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_work_auth_artifact_type CHECK (artifact_type IN ('GITHUB_REPO', 'CODE_SNIPPET', 'CASE_STUDY_DOC')),
    CONSTRAINT chk_work_auth_status CHECK (status IN ('IN_VIVA', 'COMPLETED', 'EXPIRED'))
);

CREATE INDEX idx_work_auth_proofs_user_status
    ON work_authenticity_proofs (user_id, status);

-- 4. Bảng lưu chi tiết 3 lượt câu hỏi xoáy thích ứng x 60 giây
CREATE TABLE work_viva_turns (
    id BIGSERIAL PRIMARY KEY,
    proof_id BIGINT NOT NULL REFERENCES work_authenticity_proofs(id) ON DELETE CASCADE,
    turn_number INTEGER NOT NULL,
    focus_dimension VARCHAR(40) NOT NULL,
    question_text TEXT NOT NULL,
    question_source VARCHAR(30) NOT NULL DEFAULT 'STRUCTURAL_FALLBACK',
    answer_text TEXT,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deadline_at TIMESTAMP NOT NULL,
    answered_at TIMESTAMP,
    first_key_latency_ms BIGINT,
    paste_chars INTEGER NOT NULL DEFAULT 0,
    tab_switches INTEGER NOT NULL DEFAULT 0,
    fullscreen_exits INTEGER NOT NULL DEFAULT 0,
    monotonic_typing_ratio DOUBLE PRECISION,
    turn_score INTEGER,
    ai_observation VARCHAR(500),
    CONSTRAINT uq_work_viva_turns_proof_turn UNIQUE (proof_id, turn_number),
    CONSTRAINT chk_work_viva_turn_number CHECK (turn_number BETWEEN 1 AND 3)
);

-- 5. Gắn Blind CV, Chứng chỉ Xác thực và Điểm chấm Rubric vào job_applications
ALTER TABLE job_applications
    ADD COLUMN blind_cv_id BIGINT REFERENCES candidate_blind_cvs(id) ON DELETE SET NULL,
    ADD COLUMN authenticity_proof_id BIGINT REFERENCES work_authenticity_proofs(id) ON DELETE SET NULL,
    ADD COLUMN recruiter_rubric_scores_json TEXT;
```

---

## 5. Thiết kế Chi tiết Backend (`com.internhiring.backend`)

### 5.1. Dependencies & Cấu hình
- **`[MODIFY] build.gradle`:** Thêm `implementation 'org.apache.pdfbox:pdfbox:3.0.3'`.
- **`[MODIFY] src/main/resources/application.yml`:**
  - Thêm `spring.servlet.multipart.max-file-size: 5MB` và `max-request-size: 6MB`.
  - Thêm nhóm `github` (`api-base-url`, `token: ${GITHUB_API_TOKEN:}`, `connect-timeout-ms: 2500`, `read-timeout-ms: 5000`, `max-files-analyzed: 6`, `max-chars-per-file: 3500`).
  - Thêm nhóm `authenticity` (`viva-questions-count: 3`, `viva-seconds-per-question: 65`).
  - Trong profile `test`, giữ `gemini.enabled: false`, `github.token: ""` để toàn bộ test tự động không gọi ra mạng ngoài.

### 5.2. Entities, Enums & Repositories
- **Enums mới (`entity/`):** `BlindScreeningMode`, `ArtifactType`, `VivaProofStatus`, `AuthenticationVerdict`, `VivaFocusDimension`.
- **Entities mới (`entity/`):** `CandidateBlindCv`, `WorkAuthenticityProof`, `WorkVivaTurn`.
- **Entities mở rộng:** `Job` (thêm `blindScreeningMode`, `evaluationFocusTags`), `JobApplication` (thêm `blindCv`, `authenticityProof`, `recruiterRubricScoresJson`).
- **Repositories mới (`repository/`):** `CandidateBlindCvRepository`, `WorkAuthenticityProofRepository`, `WorkVivaTurnRepository`.

### 5.3. Core Services (`service/`)
1. **`[NEW] PdfTextExtractorService.java`:**
   - Trích xuất text từ `byte[]` bằng `Loader.loadPDF(bytes)` + `PDFTextStripper` (giới hạn tối đa `10` trang, `25.000` ký tự, chặn PDF mã hóa).
   - Khi tải từ `cvId` của `User.cvList`: xác thực nghiêm ngặt URL thuộc đúng host `https://${supabase.project-ref}.supabase.co/storage/v1/object/public/cv/` (chống SSRF), timeout `5s`, giới hạn stream `5MB`.
2. **`[NEW] CvBiasScrubber.java`:**
   - Chạy **cả trước và sau LLM** để đảm bảo Zero-Leak tuyệt đối:
     - Xóa tên người dùng (cả Unicode tiếng Việt và phiên bản không dấu bỏ dấu NFD), email, SĐT, ngày sinh/tuổi, nhãn giới tính.
     - Xóa danh sách tên & viết tắt trường ĐH/CĐ Việt Nam + quốc tế (`ĐH Bách Khoa`, `HCMUT`, `HUST`, `UIT`, `HCMUS`, `FPT University`, `RMIT`, `NEU`, `FTU`, `PTIT`, `UEH`, `VNU`... và regex cụm `Đại học / Trường ĐH / University of / College of`), điểm `GPA / CGPA / Điểm TB`, xếp loại `Xuất sắc / Giỏi / Dean's List`.
     - Xóa mọi URL cá nhân (`github.com/...`, `linkedin.com/in/...`, `facebook.com/...`, `behance.net/...`) và tên CLB gắn tên trường.
   - Trả về `ScrubResult(scrubbedText, List<RedactedCategoryStat>, totalRedactedCount)`.
3. **`[NEW] BlindCvService.java`:**
   - Nhận `cvId` hoặc `MultipartFile` PDF -> `PdfTextExtractorService` -> `CvBiasScrubber` -> gọi Gemini `responseMimeType = application/json` (bọc dữ liệu trong `<cv_content>` chống prompt injection) để cấu trúc hóa thành `headlineRole`, `summaryBlind`, `skills[]`, `projects[]`, `experience[]`, `achievements[]` -> hậu kiểm Zero-Leak bằng `CvBiasScrubber` -> lưu `CandidateBlindCv` (tự động set `isActive = false` cho bản cũ).
   - Khi Gemini tắt/lỗi: tự chuyển sang `DeterministicCvSectionParser` phân tách theo tiêu đề mục (Skills / Projects / Experience / Activities).
4. **`[NEW] GitHubRepoAnalyzerService.java`:**
   - Kiểm tra chặt bằng regex `^https?://(?:www\.)?github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git|/.*)?$`.
   - Gọi GitHub REST API (`GET /repos/{owner}/{repo}`, `GET /repos/{owner}/{repo}/git/trees/{branch}?recursive=1`, đọc tối đa `6` file mã nguồn cốt lõi ưu tiên `Service`/`Controller`/business logic/SQL/React hooks, bỏ qua lockfiles & assets).
   - Xóa toàn bộ `{owner}`, `{repo}` và PII/tên trường qua `CvBiasScrubber`; tổng hợp `AnonymousArchitectureDigest` (số file, ngôn ngữ, kiến trúc module) và giữ `analyzedContextInternal` nội bộ để sinh câu hỏi. Có cache ngắn hạn (15 phút) tiết kiệm quota.
5. **`[NEW] WorkAuthenticityService.java`:**
   - Khởi tạo phiên từ `GITHUB_REPO`, `CODE_SNIPPET`, hoặc `CASE_STUDY_DOC` (hỗ trợ PDF qua `PdfTextExtractorService` hoặc Markdown text).
   - Sinh tuần tự **3 câu hỏi xoáy × 65s server (60s UI)**:
     - Turn 1 (`ARCHITECTURAL_DECISION`): xoáy vào quyết định thiết kế trong file/phần cụ thể của sản phẩm.
     - Turn 2 (`EDGE_CASE_FAILURE`): thích ứng theo sản phẩm + câu trả lời Turn 1.
     - Turn 3 (`IMPLEMENTATION_PINPOINT`): kiểm chứng chi tiết thực thi/tối ưu.
   - Chấm điểm tổng `0..100` trên 3 trục (*Architectural Ownership*, *Edge-Case Reasoning*, *Behavioral Authenticity*) kết hợp telemetry (`firstKeyLatencyMs`, `monotonicTypingRatio`, `pasteChars`, `tabSwitches`, `fullscreenExits`) và deterministic fallback khi Gemini không khả dụng.
6. **`[NEW] HiringStudioAiService.java`:**
   - `POST /api/recruiter/jobs/ai-draft`: biến 2–3 câu mô tả tự nhiên của Recruiter thành bản nháp tin hoàn chỉnh (`title`, `description` theo khối Markdown, `jobType`, `workMode`, `blindScreeningMode = BLIND_CV_WITH_VIVA`, `evaluationFocusTags[]`, `slaDays`), kèm fallback theo từ khóa vị trí khi offline.
7. **Cập nhật Services hiện có:**
   - `RecruiterJobService`, `JobService`, `ModerationService`: đồng bộ `blindScreeningMode` (giữ `blindModeEnabled = (mode != STANDARD_CV)`) và `evaluationFocusTags`.
   - `JobApplicationService`: mở rộng `POST /api/candidates/jobs/{jobId}/apply` cho **1-Click Blind Apply** (`BLIND_CV_ONLY` yêu cầu `activeBlindCv`; `BLIND_CV_WITH_VIVA` yêu cầu thêm `authenticityProofId` trạng thái `COMPLETED`), tạo đơn `BLIND_REVIEW`, `isBlind = true`, cấp `anonymousCode`, gán `slaDeadlineAt` và gửi thông báo Zero-Leak.
   - `RecruiterApplicationService`: thêm `getApplicationDossier(recruiter, jobId, appId)` và `updateRubricScores(...)`; khi `SHORTLISTED`, tự động unmask đồng thời PDF CV gốc (`appliedCvUrl`), link GitHub/Sản phẩm gốc (`originalUrl`) và thông tin liên hệ.

### 5.4. Hợp đồng REST API Mới & Mở rộng

| Method | Path | Role | Chức năng & Quy tắc Zero-Leak |
| --- | --- | --- | --- |
| `GET` | `/api/candidates/blind-passport` | `CANDIDATE` | Trả về `activeBlindCv` (kèm thống kê định kiến đã khử) + danh sách `workProofs` đã xác thực hoặc đang dở. |
| `POST` | `/api/candidates/blind-passport/blind-cv` | `CANDIDATE` | Tạo Blind CV từ `cvId` (JSON) hoặc `MultipartFile` PDF (`multipart/form-data`). |
| `POST` | `/api/candidates/blind-passport/viva/start` | `CANDIDATE` | Bắt đầu phiên 3 phút từ `GITHUB_REPO` / `CODE_SNIPPET` / `CASE_STUDY_DOC` (hỗ trợ multipart PDF). Trả về `AnonymousArchitectureDigest` + Câu hỏi Turn 1 + `turnDeadlineAt`. |
| `POST` | `/api/candidates/blind-passport/viva/{proofId}/answer` | `CANDIDATE` | Nộp câu trả lời + telemetry của lượt hiện tại; trả về Câu hỏi Turn kế tiếp (`2` hoặc `3`) hoặc Chứng chỉ hoàn tất sau Turn 3. |
| `DELETE` | `/api/candidates/blind-passport/viva/{proofId}` | `CANDIDATE` | Xóa chứng chỉ nháp/cũ (chặn xóa nếu đang gắn vào đơn ứng tuyển đang mở). |
| `POST` | `/api/recruiter/jobs/ai-draft` | `RECRUITER` | AI Co-Pilot dựng bản nháp tin tuyển dụng cho Hiring Studio từ mô tả ngắn. |
| `GET` | `/api/recruiter/jobs/{jobId}/applications/{appId}/dossier` | `RECRUITER` | Hồ sơ tổng hợp cho Blind Assessment Cockpit (`blindCv`, `authenticityProof`, `microTaskSubmission`, `rubricScores`). **Zero-Leak:** `appliedCvUrl`, `originalUrl`, `applicantEmail/Name/Phone` đều `null` khi `unmaskedAt == null`. |
| `PATCH` | `/api/recruiter/jobs/{jobId}/applications/{appId}/rubric-score` | `RECRUITER` | Lưu điểm chấm theo từng tiêu chí trong `evaluationFocusTags`. |
| `POST` | `/api/candidates/jobs/{jobId}/apply` *(Mở rộng)* | `CANDIDATE` | Nhận thêm `authenticityProofId` (optional) để thực hiện **1-Click Blind Apply** cho `BLIND_CV_ONLY` và `BLIND_CV_WITH_VIVA`. |

- Cập nhật khóa thông báo lỗi/thành công song ngữ tại `messages_vi.properties` và `messages_en.properties`.

---

## 6. Thiết kế Chi tiết Frontend (`d:\Users\Documents\GitHub\Intern_Hiring`)

### 6.1. API Client & i18n Song ngữ (100% tuân thủ `docs/rule.md`)
- **`[NEW] src/api/blindPassport.ts`** + **`[MODIFY] src/api/recruiter.ts`, `src/api/jobs.ts`, `src/api/moderator.ts`, `src/lib/api.ts`:** Khai báo đầy đủ TS types (`BlindScreeningMode`, `BlindCvProfile`, `RedactedCategoryStat`, `WorkAuthenticityProof`, `WorkVivaTurn`, `VivaTurnTelemetry`, `RecruiterBlindDossierResponse`, `AiJobDraftResponse`) và client methods.
- **`[MODIFY] src/locales/vi.json` & `src/locales/en.json`:** Bổ sung đầy đủ các namespace `blindPassport.*`, `viva.*`, `hiringStudio.*`, `cockpit.*` (đồng bộ 100% khóa và placeholder, không hardcode chữ Việt/Anh trong TSX).

### 6.2. Xóa bỏ Form truyền thống — Trang Full-Screen `Hiring Studio` (`/recruiter/studio`)
- **`[MODIFY] src/App.tsx`:** Đăng ký route lazy `/recruiter/studio`, `/recruiter/studio/:jobId`, và `/blind-passport`.
- **`[NEW] src/features/studio/HiringStudioPage.tsx`, `StudioBlockEditor.tsx`, `StudioLivePreview.tsx`:**
  - Bố cục toàn màn hình chia 2 khung kéo giãn bằng `ResizablePanelGroup` (`react-resizable-panels`):
    - **Khung trái:** Thanh **AI Co-Pilot Brief** (*gõ 2–3 câu nhu cầu -> dựng ngay bản tin*) + trình soạn theo khối có menu lệnh `/` (`cmdk`) + chọn nhanh dạng Chip (Loại công việc, Hình thức, Mức lương, Chi nhánh) + **4 Thẻ Chiến lược Sàng lọc** (`BLIND_CV_WITH_VIVA` gắn nhãn khuyến nghị Brand Blue, `BLIND_CV_ONLY`, `MICRO_TASK`, `STANDARD_CV`) + **Thanh trượt Cam kết SLA (`3–14` ngày)** bằng `@radix-ui/react-slider` + thẻ `evaluationFocusTags`.
    - **Khung phải:** **Live Interactive Preview** chuyển tức thì giữa 3 tab: *Thẻ tin trên sàn*, *Trang Chi tiết tin*, và *Mô phỏng Hồ sơ Ẩn danh HR sẽ nhận*.
- **`[MODIFY] src/pages/RecruiterDashboard.tsx`:** Gỡ bỏ hoàn toàn khối `<form>` 24 ô nhập liệu khỏi Dashboard; thay bằng **Hiring Studio Launchpad Card** gọn sắc nét (vẫn khóa nút tạo mới khi `postingBlockedBySla = true`, nút Sửa tin dẫn thẳng sang `/recruiter/studio/:jobId`).

### 6.3. Không gian Ứng viên: `Blind CV & 3-Minute Viva Studio` (`/blind-passport`)
- **`[NEW] src/features/passport/BlindPassportPage.tsx`, `BlindCvComparisonView.tsx`, `VivaArenaPanel.tsx`, `useCognitiveTypingTelemetry.ts`:**
  - **Tab 1 — Tấm khiên Automated Blind CV:** Chọn CV có sẵn hoặc kéo thả PDF mới -> hiển thị **Màn hình Đối chiếu Song song 2 Cột**: cột trái thống kê trực quan từng nhóm định kiến đã được che chắn (*Họ tên & Liên hệ*, *Trường ĐH*, *GPA*, *Giới tính & Tuổi*, *URL cá nhân*), cột phải hiển thị bản **Blind CV chuẩn hóa** đúng như HR nhìn thấy ở Vòng 1.
  - **Tab 2 — Phòng Vấn đáp "Làm thật hiểu thật" 3 phút:** Chọn nguồn (*GitHub Repo*, *Module Code*, *Bài viết/Case Study*), xem bản tóm tắt kiến trúc đã ẩn danh -> yêu cầu bật **Desktop Fullscreen API** -> trả lời tuần tự 3 câu hỏi × 60 giây với hook `useCognitiveTypingTelemetry` ghi âm thầm `firstKeyLatencyMs`, `monotonicTypingRatio`, `pasteChars`, `tabSwitches`, `fullscreenExits` -> xuất thẻ **Chứng chỉ Verified Work Proof** tái sử dụng.
- **`[NEW] src/components/jobs/BlindOneClickApplyDialog.tsx`** + **`[MODIFY] src/pages/Profile.tsx`, `src/pages/Jobs.tsx`, `src/pages/JobDetail.tsx`, `src/pages/Applications.tsx`:**
  - Gắn thẻ lối tắt & trạng thái Blind Passport ngay trong `Profile.tsx`.
  - Khi ứng viên bấm Ứng tuyển vào tin `BLIND_CV_WITH_VIVA` / `BLIND_CV_ONLY`: nếu đã có đủ Blind CV & Chứng chỉ 3 phút -> nộp trong **1 click**; nếu chưa có -> chuyển thẳng sang `/blind-passport?returnJobId=...`.

### 6.4. Buồng Đánh giá `Blind Assessment Cockpit` cho Recruiter & Cập nhật Moderator
- **`[NEW] src/features/recruiter/BlindAssessmentCockpitDialog.tsx`:**
  - Hiển thị đồng bộ 3 khu vực: **(1) Hồ sơ Blind CV chuẩn hóa**, **(2) Báo cáo Vấn đáp 3 phút + Tóm tắt Kiến trúc Ẩn danh + Biểu đồ Nhịp gõ & Tập trung (`recharts`)**, **(3) Bảng chấm điểm Trọng số (`evaluationFocusTags`)**.
  - Nút **`Duyệt Vòng 1 & Mở khóa Hồ sơ (SHORTLISTED)`** mở khóa tức thì link PDF CV gốc, link GitHub/Sản phẩm thật và thông tin liên hệ.
- **`[MODIFY] src/pages/ModeratorDashboard.tsx`:** Hiển thị huy hiệu `blindScreeningMode` và `evaluationFocusTags` trong danh sách và modal kiểm duyệt tin.

---

## 7. Lộ trình Thực thi Theo Đội Ngũ Multi-Agent (4 Phases)

Khuyến nghị chạy theo quy trình đội ngũ chuyên trách (**Dispatcher -> DB Worker -> Service Worker -> API Worker -> QA Verifier -> FE Workers -> Reporter**) chia 4 chặng rõ ràng:

1. **Phase 1 — Backend Schema (`V31`) & Đề tài 1 (Automated Blind CV):**
   - Thêm `PDFBox 3` vào `build.gradle`, cấu hình `application.yml`, tạo Flyway `V31`, Entities/Repositories mới, xây dựng `PdfTextExtractorService`, `CvBiasScrubber`, `BlindCvService` và endpoint tạo/xem Blind CV.
2. **Phase 2 — Backend Đề tài 2 (3-Min AI Viva), Hiring Studio AI & QA Suite:**
   - Xây dựng `GitHubRepoAnalyzerService`, `WorkAuthenticityService`, `HiringStudioAiService`, `BlindPassportController`, mở rộng `JobApplicationService` & `RecruiterApplicationService` (`/dossier`, `/rubric-score`, full unmask).
   - Viết đầy đủ bộ JUnit QA tests mới và chạy `.\gradlew.bat test build` đảm bảo **100% PASS, 0 regression**.
3. **Phase 3 — Frontend Core, Hiring Studio (`/recruiter/studio`) & Blind Passport (`/blind-passport`):**
   - Triển khai API types + từ điển song ngữ `vi.json`/`en.json`.
   - Xây dựng trang Full-Screen `Hiring Studio` (xóa form cũ khỏi `RecruiterDashboard.tsx`) và trang `Blind Passport` (Đối chiếu Blind CV + Phòng Vấn đáp 3 phút Desktop Fullscreen).
4. **Phase 4 — Frontend Cockpit, 1-Click Apply, Kiểm thử Toàn diện & Walkthrough:**
   - Xây dựng `BlindAssessmentCockpitDialog`, `BlindOneClickApplyDialog`, cập nhật `Profile`, `Jobs`, `JobDetail`, `Applications`, `ModeratorDashboard`.
   - Chạy đủ 4 cổng kiểm định FE (`check:i18n`, `tsc --noEmit`, `lint`, `build`) + kiểm toán tĩnh Brand Book + xuất báo cáo bàn giao & kịch bản demo.

---

## 8. Kế hoạch Kiểm thử Tự động & Kịch bản Demo Bảo vệ Đồ án

### 8.1. Kiểm thử Tự động Backend (`d:\Users\Documents\GitHub\Intern_Hiring_Backend`)
- **Test suites mới bắt buộc viết độc lập bởi QA Verifier:**
  - `CvBiasScrubberTests`: kiểm chứng xóa sạch họ tên tiếng Việt có dấu/không dấu, email, SĐT, 30+ tên trường ĐH/viết tắt, GPA hệ 4 & hệ 10, URL cá nhân và CLB gắn tên trường.
  - `PdfTextExtractorAndBlindCvServiceTests`: tạo file PDF thật trong RAM bằng `PDFBox` (`PDDocument`), test trích xuất -> khử định kiến -> `MockRestServiceServer` Gemini + Deterministic Fallback + chặn SSRF URL lạ.
  - `GitHubRepoAnalyzerAndVivaServiceTests`: mock GitHub Tree/Content API + 3 lượt hỏi xoáy Gemini, kiểm chứng **Zero-Leak** (`originalUrl`/`owner` = `null` trước khi `SHORTLISTED`), tính điểm kết hợp telemetry và mở khóa khi `SHORTLISTED`.
  - `HiringStudioAndBlindApplyIntegrationTests`: kiểm chứng `ai-draft`, 4 chế độ `BlindScreeningMode`, **1-Click Blind Apply** tái sử dụng chứng chỉ cho nhiều Job và tích hợp Anti-Ghosting SLA.
- **Lệnh xác minh:** `.\gradlew.bat test build` *(Lưu ý môi trường Windows: nếu chạy trong sandbox báo `Access is denied` ở thư mục `.gradle`, chạy với `BypassSandbox: true`).*

### 8.2. Kiểm thử Tự động Frontend (`d:\Users\Documents\GitHub\Intern_Hiring`)
- **4 lệnh kiểm định bắt buộc đều phải PASS 0 lỗi mới:**
  ```powershell
  npm run check:i18n
  .\node_modules\.bin\tsc.cmd -p tsconfig.json --noEmit
  npm run lint
  npm run build
  ```
  *(Lưu ý Windows: nếu `.vfox` bị sandbox chặn, chạy với `BypassSandbox: true`).*
- **Kiểm toán tĩnh:** 100% khóa mới cân bằng `vi.json`/`en.json`, `en.json` không sót ký tự tiếng Việt, 0 màu `purple-/violet-/indigo-`, 0 `text-white` trên nền `#E7B008`, 0 `dangerouslySetInnerHTML`.

### 8.3. Kịch bản Demo 4 Phút Thuyết phục Hội đồng Bảo vệ Đồ án
1. **Phút 1 — Hiring Studio (Recruiter):** Mở `/recruiter/studio`, gõ 2 câu mô tả tuyển *Thực tập sinh Backend Java* vào AI Co-Pilot -> bản tin và Live Preview dựng xong trong 2 giây -> chọn chế độ *Blind CV + Xác thực sản phẩm 3 phút* -> xuất bản.
2. **Phút 2 — Automated Blind CV (Ứng viên):** Tạo 2 hồ sơ đối lập (*Ứng viên A: trường top, GPA 3.9 nhưng nộp repo copy không trả lời được vấn đáp*; *Ứng viên B: trái ngành, GPA 2.6 nhưng làm thật trả lời sắc bén*). Chiếu màn hình đối chiếu song song tại `/blind-passport` cho hội đồng thấy tên trường, GPA và link cá nhân bị tẩy sạch 100%.
3. **Phút 3 — 3-Minute AI Viva & 1-Click Apply (Ứng viên):** Dán link GitHub dự án đồ án thật -> vào Fullscreen trả lời 3 câu hỏi xoáy trực tiếp vào file code trong repo -> nhận chứng chỉ `VERIFIED_AUTHOR` -> bấm **1-Click Blind Apply** vào 2 tin tuyển dụng liên tiếp không phải làm lại bài.
4. **Phút 4 — Blind Assessment Cockpit & Unmask (Recruiter):** Mở Cockpit cho hội đồng xem *Ứng viên B* đứng đầu bảng với điểm xác thực cao hơn *Ứng viên A* khi cả hai đều đang ẩn danh -> bấm **Duyệt Vòng 1 & Mở khóa Hồ sơ** -> PDF CV gốc và link GitHub thật lập tức hiện ra, chứng minh trực quan giá trị công bằng và chống AI của toàn hệ thống.

---

## 9. Prompt Khởi động Nhanh cho Fresh Session

Copy đoạn sau dán vào phiên làm việc mới để triển khai ngay theo đúng bản thiết kế này:

```text
Đọc kỹ kế hoạch chi tiết tại @[d:\Users\Documents\GitHub\Intern_Hiring_Backend\docs\BLIND_CV_AUTHENTICITY_PRODUCTION_PLAN.md] cùng tài liệu quy chuẩn Frontend @[d:\Users\Documents\GitHub\Intern_Hiring\docs\rule.md] và @[d:\Users\Documents\GitHub\Intern_Hiring\docs\INTERNHIRING_BRAND_BOOK.md]. Triển khai lần lượt theo 4 Phase trong kế hoạch trên nhánh feat/blind-microtask-sla của cả hai repo (Backend trước, chạy gradlew test build xanh 100%, rồi sang Frontend chạy đủ check:i18n, tsc, lint, build). Giữ nguyên toàn bộ tính năng Anti-Ghosting SLA & Micro-Task V1 đã có và không revert docs/rule.md.
```
