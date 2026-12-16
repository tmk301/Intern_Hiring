# Tổng hợp lỗi thiết kế & Kế hoạch Refactor Frontend (`Intern_Hiring`)

Gốc đường dẫn: `d:\Users\Documents\GitHub\Intern_Hiring`. Tài liệu này tổng hợp các lỗi kiến trúc, i18n, hiệu năng, TypeScript và đồng bộ contract với backend, kèm hướng sửa ưu tiên theo từng giai đoạn.

---

## 1. Hệ thống i18n (Ưu tiên cao)

### 1.1. Cấu hình `i18next` và `LanguageSwitcher` không chuẩn
- **`src/lib/i18n.ts:17-26`**: Thiếu `supportedLngs: ["vi", "en"]`, `nonExplicitSupportedLngs: true` và `load: "languageOnly"`. Khi `LanguageDetector` nhận locale đầy đủ như `en-US` hoặc `vi-VN`, `i18n.language` giữ nguyên mã dài.
- **`src/components/ui/LanguageSwitcher.tsx:19`**: Bind `<Select value={i18n.language}>` trong khi `<SelectItem>` chỉ có `"vi"` và `"en"` → trình duyệt `en-US`/`vi-VN` làm dropdown hiển thị trống. Cần đổi sang `i18n.resolvedLanguage ?? "vi"`.
- **`index.html:2`**: Hardcode `<html lang="en">` dù `fallbackLng` là `"vi"`, và không đồng bộ `document.documentElement.lang` khi `i18n.on("languageChanged", ...)` chạy.
- **`src/lib/api.ts:75`**: Gửi header `Accept-Language` bằng `localStorage.getItem("i18nextLng") || "vi"` thay vì `i18n.resolvedLanguage || "vi"`, dễ lệch trạng thái thực tế.
- **Một namespace duy nhất**: Toàn bộ ~1.200 dòng dịch/ngôn ngữ nhồi vào 1 file `vi.json` / `en.json` và bundle thẳng vào JS chính, không tách namespace (`common`, `auth`, `jobs`, `purchase`, `admin`, `recruiter`, `moderator`, `profile`).

### 1.2. Lệch key, sót dịch và sai chuẩn đặt tên giữa `vi.json` và `en.json`
- **Chuỗi tiếng Việt bị lọt trong `src/locales/en.json`**:
  - `validation.invalidFormat`, `validation.invalidRegex` (`en.json:199-200`)
  - `recruiter.jobs.searchPlaceholder` (`en.json:578`: `"Tìm kiếm tiêu đề, công ty..."`)
  - `profile.cv_upload_time` (`en.json:710`: `"Ngày tải lên"`)
  - `moderator.companies.emptyGallery`, `moderator.collapse`, `moderator.expand`, `moderator.rejectReasonPlaceholder` (`en.json:758-762`)
  - `admin.auditLogs.testDescription` (`en.json:1008`)
  - `companyProfile.noMap`, `companyProfile.viewOnGoogleMaps` (`en.json:1181-1182`)
- **Tiếng Việt thiếu dấu trong `src/locales/vi.json`**:
  - `profile.emailNotificationsSaved`, `profile.emailNotificationsSaveError` (`vi.json:731-732`).
- **Lệch tập key giữa hai ngôn ngữ**:
  - `en.json` thiếu: `recruiter.form.editTitle`, `recruiter.form.saveChanges`, toàn bộ `recruiter.history.*`, 5 key `recruiter.toast.*` (`loadApplicationsError`, `updateApplicationStatusSuccess`, `updateApplicationStatusError`, `loadHistoryError`, `updateSuccess`), `jobs.filters.options.cities`, `jobs.filters.options.districts`.
  - `vi.json` thiếu: `admin.roleChangeAdminConfirm`, `admin.users.revokeRecruiter`, và thiếu cấu trúc plural (`daysRemaining_one/_other`, `orderCount_one/_other`).
- **Tên key không thống nhất**: Trộn `snake_case` và `camelCase` trong cùng một nhóm (`profile.personal_info`, `last_name`, `cv_title`, `cv_upload_time` lẫn `lastNamePlaceholder`, `manageCv`, `defaultCv`).
- **Trùng lặp ngữ nghĩa**: `jobs.apply.loginRequired`/`candidateOnly`/`success` bị lặp lại trong `jobs.toast.*`; `common.cancel`/`save`/`back` bị lặp trong `profile.*` và `home.employerRequest.*`.

### 1.3. Hardcode text & locale trong component
- **`src/components/MembershipModal.tsx` (337 dòng)**: 100% hardcode tiếng Việt, không dùng `useTranslation()`, hardcode `Intl.NumberFormat("vi-VN")`.
- **`src/pages/Jobs.tsx:749-799`**: Toàn bộ modal chọn CV hardcode tiếng Việt (`"Chọn CV ứng tuyển"`, `"Bạn chưa có CV nào"`, `"Ngày tải lên:"`, `"Hủy bỏ"`, `"Default"`, `toLocaleDateString('vi-VN')`) dù đã có sẵn `jobs.apply.*` và `JobDetail.tsx` đã dịch.
- **Hardcode lẻ**: `"Default"` (`src/pages/JobDetail.tsx:534`), `"Email"` & `"ten@example.com"` (`src/pages/Login.tsx:239,244`), `Intl.NumberFormat("vi-VN")` (`src/pages/RecruiterDashboard.tsx:156`).
- **Format locale thiếu helper chung**: Nhiều nơi tự viết `i18n.language?.startsWith("vi") ? "vi-VN" : "en-US"`, nơi khác dùng `resolvedLanguage?.startsWith("en")`, nơi khác hardcode `"vi-VN"`.

### 1.4. Chồng chéo i18next và Sanity CMS
- **`src/lib/sanityInterfaceText.ts` (720 dòng)**: Tồn tại song song với i18next, buộc mọi component phải bọc `uiText("key", t("key"))` và duy trì bảng mapping key thủ công khổng lồ (`profileDefaultKeyMap`, `homeContentKeyMap`, `fixedPageContentKeyMaps`).
- **Bug ghi đè tiếng Anh**: `mergeProfileDefaultTextItems` (`src/lib/sanityInterfaceText.ts:465-466`) gán cả `valueVi` và `valueEn` bằng cùng `profileDefaultItem.value`.
- **Nhấp nháy giao diện**: `useSanityInterfaceText` (`src/lib/sanityInterfaceText.ts:623`) trả về `""` khi `isLoading`, gây giật layout / trống text.
- **Raw key trong state**: `src/context/AuthContext.tsx:35` lưu chuỗi `"auth.restrictedMessage"` vào state rồi nơi khác mới gọi `t(restrictedMessage)` → không có type-safety.

**Hướng sửa i18n**:
1. Chuẩn hóa `i18n.ts` (`supportedLngs: ["vi", "en"]`, `load: "languageOnly"`, đồng bộ `<html lang>`, tạo `src/types/i18next.d.ts` để kiểm tra type cho mọi key `t(...)`).
2. Chia locale thành các namespace theo domain (`common`, `auth`, `home`, `jobs`, `purchase`, `profile`, `recruiter`, `moderator`, `admin`), thống nhất toàn bộ key sang `camelCase`, bổ sung script CI/npm kiểm tra key parity + cấm ký tự tiếng Việt trong `en`.
3. Tạo helper tập trung `src/lib/formatters.ts` (`getLocale()`, `formatDate()`, `formatDateTime()`, `formatCurrency()`) dựa trên `i18n.resolvedLanguage`.
4. Rút gọn hoặc tách rõ vai trò Sanity CMS (chỉ quản lý marketing/banner/sections, không bọc từng label form đã có trong i18n).

---

## 2. Kiến trúc & Tổ chức mã nguồn

### 2.1. God-components quá lớn
| File | Số dòng | Vấn đề |
|---|---:|---|
| `src/pages/AdminDashboard.tsx` | 2.281 | Nhồi 6 màn hình quản trị (users, jobs, employer requests, audit logs, email format, loading screen) vào 1 component |
| `src/pages/ModeratorDashboard.tsx` | 1.744 | Gộp quản lý job, duyệt công ty, bảng, dialog, bộ lọc, sort vào 1 file |
| `src/pages/Purchase.tsx` | 1.651 | Gộp trang giá, lịch sử đơn, checkout 3 tab, countdown timer, xử lý callback Stripe |
| `src/pages/RecruiterDashboard.tsx` | 1.650 | Gộp form tạo/sửa job, danh sách job, duyệt CV ứng viên, lịch sử chỉnh sửa |
| `src/pages/Profile.tsx` | 1.489 | Gộp thông tin cá nhân, đổi mật khẩu, quản lý CV, crop avatar, trích màu chủ đạo, hồ sơ công ty |
| `src/lib/api.ts` | 955 | Nhồi toàn bộ DTO types và HTTP clients của mọi domain vào 1 file |
| `src/pages/Jobs.tsx` | 841 | Nhồi toàn bộ parser/regex lọc lương, địa chỉ, kinh nghiệm lẫn UI danh sách và modal ứng tuyển |

### 2.2. Lặp code & Dead code
- **Helper bị copy-paste ở nhiều file**: `getErrorMessage`, `formatDate`, `formatDateOnly`, `parseJsonArray`/`parseCompanyAddresses`, `compareNullable`, `getTimeValue`, `getOptionLabel` lặp lại ở `Home`, `Jobs`, `JobDetail`, `AdminDashboard`, `ModeratorDashboard`, `RecruiterDashboard`, `Profile`, `CompanyProfile`.
- **Modal chọn CV bị nhân bản**: `src/pages/Jobs.tsx:738-805` và `src/pages/JobDetail.tsx:477-565` viết 2 bản khác nhau (bản ở `Jobs.tsx` chưa i18n). Cần tách thành 1 component dùng chung `ApplyJobDialog`.
- **6 Route Guard trùng logic**: `src/App.tsx:37-145` viết 6 component (`AdminRoute`, `ModeratorRoute`, `AdminOrModeratorRoute`, `RecruiterRoute`, `CandidateRoute`, `CandidateOrRecruiterRoute`) lặp y hệt nhau (trong khi còn tồn tại `src/components/ui/UserProtectedRoute.tsx`). Cần gom thành `<RoleRoute allowedRoles={[...]} />`.
- **Dead code trong Navbar**: `src/components/ui/Navbar.tsx:56,361-364` render `<MembershipModal isOpen={isMembershipModalOpen} />` nhưng `setIsMembershipModalOpen` không bao giờ được gọi; toàn bộ `MembershipModal.tsx` thừa và lệch với `Purchase.tsx`.
- **Lặp menu Desktop/Mobile**: `src/components/ui/Navbar.tsx` viết lại cùng danh sách link 2 lần.
- **3 file lockfile cùng tồn tại ở root**: `package-lock.json`, `pnpm-lock.yaml`, `bun.lockb` — dễ lệch phiên bản dependency giữa các máy. Chỉ nên giữ 1 package manager duy nhất.

### 2.3. Dùng lẫn lộn thư viện cùng mục đích
- **2 hệ thống Toast song song**: `src/App.tsx:300-301` mount cả `<Toaster />` (`use-toast`) và `<Sonner />` (`sonner`). Một nửa trang dùng `sonner`, nửa còn lại (`Jobs`, `JobDetail`, `Profile`) dùng `use-toast`. Nên thống nhất về `sonner` và gỡ `use-toast`/`toaster`.
- **`@tanstack/react-query` cài sẵn nhưng bỏ trống**: `QueryClientProvider` đã bọc ở `App.tsx`, nhưng chỉ `ModeratorDashboard.tsx` dùng `useQuery`/`useMutation`. Các trang còn lại tự viết `useEffect` + `useState` + `let mounted = true`, không chia sẻ cache (`listFavoriteJobs` gọi lặp ở `Home`, `Jobs`, `JobDetail`).
- **`react-hook-form` + `zod`** chỉ dùng ở `Login`/`Register`, còn các form phức tạp (`RecruiterDashboard`, `Profile`, `RecruiterVerification`) vẫn quản lý state và validate thủ công.

---

## 3. TypeScript, Error Handling & Hiệu năng

- **Tắt toàn bộ strict mode (`tsconfig.json:9-15`)**: `noImplicitAny: false`, `strictNullChecks: false`, `noUnusedLocals: false`, `noUnusedParameters: false`, `allowJs: true`. Không bắt được lỗi null/type ở compile-time (như lỗi runtime `items.slice is not a function`).
- **Thiếu `ErrorBoundary`**: `src/App.tsx` không bọc `ErrorBoundary` → bất kỳ lỗi render nào làm trắng toàn bộ trang.
- **Không có code splitting**: `src/App.tsx:10-28` import đồng bộ toàn bộ 18 trang (kèm `recharts`, `@stripe/stripe-js`, `framer-motion`) vào initial bundle. Cần dùng `React.lazy` + `Suspense` theo route.
- **Sai dependency của `useEffect` gây gọi lại API & sai số liệu**:
  - `src/pages/Jobs.tsx:440` và `src/pages/JobDetail.tsx:124` đưa `t` vào dependency array của `useEffect` fetch dữ liệu → mỗi lần đổi ngôn ngữ gọi lại API, làm tăng ảo `viewCount` của job.
  - `src/context/AuthContext.tsx:60-92` vừa gọi `supabase.auth.getSession()` + `fetchUserProfile`, vừa lắng nghe `onAuthStateChange` (tự phát `INITIAL_SESSION`) → gọi trùng `/api/auth/me` 2 lần mỗi lần load trang.
- **UX loading gây cản trở thao tác**:
  - `src/lib/api.ts:62` bật global full-screen loading overlay cho mọi `POST`/`PUT`/`PATCH`/`DELETE` (kể cả bấm tim favorite, đánh dấu đã đọc thông báo).
  - `src/App.tsx:224-238` ép hiện full-screen `<LoadingScreen>` mỗi khi chuyển route theo `overlayMinimumMs`.
- **Bộ lọc & phân trang sai kiến trúc**:
  - `src/pages/Jobs.tsx:347` hardcode mặc định `city: "79"` (TP.HCM), ẩn ngầm toàn bộ việc làm ở các tỉnh khác khi vào `/jobs`.
  - Lọc lương/kinh nghiệm/địa chỉ chạy bằng regex tiếng Việt trên client (`Jobs.tsx:95-305`), không đồng bộ với phân trang server-side (`page`, `size`, header `X-Total-Count`).

---

## 4. Lệch Contract với Backend & Bảo mật phía Client

- **Gọi endpoint giả lập thanh toán đã tắt ở backend**: `src/pages/Purchase.tsx:452` và `src/components/MembershipModal.tsx:102` vẫn gọi `/api/purchases/simulate-payment` (đã bị vô hiệu hóa mặc định sau khi vá Critical C1). Cần gỡ tab VietQR/Card giả lập hoặc chỉ hiện khi `import.meta.env.DEV`.
- **Lệch convention DTO**: `src/lib/api.ts:255-276` định nghĩa `RecruiterJobPost` theo `snake_case` (`employer_name`, `created_at`, `deleted_at`) trong khi các DTO job khác dùng `camelCase`, và `RecruiterDashboard.tsx:62-81` tự khai báo lại type `RecruiterJob` trùng lặp.
- **Thiếu action & thừa param ở `api.ts`**:
  - `src/lib/api.ts:333-350` thiếu `"USER_DELETED"` trong union `AuditAction`.
  - `src/lib/api.ts:656` truyền thừa query `?jobId=...` dù `jobId` đã nằm trong path `/api/recruiter/jobs/{jobId}/applications`.
  - Thiếu method gọi endpoint mới `PATCH /api/recruiter/jobs/{id}/restore` và `includeTrash` trên `recruiterApi.listJobs`.
- **An toàn hiển thị & metadata**:
  - `src/pages/JobDetail.tsx:456-467` và `src/pages/CompanyProfile.tsx` nhúng `<iframe src={company.mapUrl}>` với `sandbox="allow-scripts allow-same-origin allow-popups"` mà chưa validate whitelist domain (`https://www.google.com/maps/embed...`) trước khi render.
  - `src/pages/Login.tsx:198` chèn trực tiếp `loginHero.imageUrl` vào CSS `url(...)`.
  - `index.html:16` còn sót `<meta name="twitter:site" content="@lovable_dev" />`.

---

## 5. Lộ trình Refactor đề xuất

1. **Giai đoạn 1 — An toàn & dọn nền tảng (Quick Wins)**:
   - Thêm `ErrorBoundary` trong `App.tsx`, thêm `React.lazy` + `Suspense` cho các route lớn.
   - Bỏ `t` khỏi dependency của `useEffect` gọi API (`Jobs.tsx`, `JobDetail.tsx`); bỏ gọi trùng `/api/auth/me` trong `AuthContext.tsx`.
   - Tắt auto global full-screen loading cho các mutation nhỏ (chỉ bật khi caller truyền `globalLoading: true`).
   - Gỡ `MembershipModal.tsx` (dead code), bỏ 1 trong 2 hệ thống toast (giữ `sonner`), bỏ 2 lockfile thừa, sửa `index.html`.
   - Bỏ mặc định `city: "79"` ở `Jobs.tsx`, đồng bộ `AuditAction` (`USER_DELETED`) và gỡ luồng `simulatePayment` trên production.
2. **Giai đoạn 2 — Chuẩn hóa i18n**:
   - Sửa `i18n.ts`, `LanguageSwitcher.tsx`, `api.ts` (`resolvedLanguage`, `supportedLngs`, `<html lang>`).
   - Chia namespace, chuẩn hóa `camelCase`, bổ sung & sửa toàn bộ key thiếu/sót tiếng Việt trong `vi.json`/`en.json`.
   - Tạo `src/types/i18next.d.ts` + script kiểm tra parity locale trong `package.json`.
   - Xóa toàn bộ hardcode trong `Jobs.tsx`, `JobDetail.tsx`, `Login.tsx`, `RecruiterDashboard.tsx`; gom format ngày/tiền vào `src/lib/formatters.ts`.
   - Sửa bug `mergeProfileDefaultTextItems` và tách bạch Sanity CMS khỏi UI strings.
3. **Giai đoạn 3 — Tái cấu trúc theo Feature & React Query**:
   - Tách `src/lib/api.ts` thành `src/api/{client,auth,jobs,recruiter,admin,moderator,purchase,company,notifications}.ts`.
   - Tách các God-components (`AdminDashboard`, `ModeratorDashboard`, `RecruiterDashboard`, `Purchase`, `Profile`) thành `src/features/<domain>/...` và tách các component dùng chung (`ApplyJobDialog`, `RoleRoute`, `DataTable`, `JobCard`).
   - Chuyển toàn bộ data fetching sang `@tanstack/react-query` để chia sẻ cache (đặc biệt `favorites`, `profile`, `plans`, `jobs`).
4. **Giai đoạn 4 — Bật TypeScript Strict**:
   - Bật dần `strictNullChecks: true`, `noImplicitAny: true`, `noUnusedLocals: true` trong `tsconfig.app.json` và dọn sạch các lỗi kiểu.
