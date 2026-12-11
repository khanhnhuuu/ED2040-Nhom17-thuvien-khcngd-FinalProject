"use strict";

const STORAGE_KEY = "khcngd-library-v1";
const ADMIN_EMAIL = "nhu.bk2511929@sis.hust.edu.vn";
const DEFAULT_ADMIN_PASSWORD = "15042007";
const FINE_PER_DAY = 5000;
const MAX_ACTIVE_LOANS = 3;

const app = document.getElementById("app");
const bookDialog = document.getElementById("book-dialog");
const otpDialog = document.getElementById("otp-dialog");
const bookFormDialog = document.getElementById("book-form-dialog");

let state = loadState();
let ui = {
  page: "login",
  libraryQuery: "",
  category: "",
  availability: "",
  libraryPage: 1,
  adminTab: "circulation",
  adminQuery: "",
  adminPage: 1,
  pendingOtp: null,
  pendingOtpEmail: "",
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function seedState() {
  return {
    version: 1,
    books: SAMPLE_BOOKS.map((book, index) => ({ ...book, id: index + 1 })),
    loans: [],
    reviews: [],
    news: [
      {
        id: 1,
        kind: "Thông báo",
        title: "Chào mừng đến với Thư viện KH&CNGD",
        body: "Sinh viên có thể tra cứu tài liệu, đăng ký mượn và theo dõi hạn trả trực tuyến.",
        createdAt: new Date().toISOString(),
      },
    ],
    users: [{ email: ADMIN_EMAIL, role: "admin", passwordHash: null }],
    adminPasswordHash: null,
    session: null,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.books) || parsed.books.length !== 200) {
      throw new Error("Dữ liệu lưu trữ không hợp lệ.");
    }
    parsed.loans ||= [];
    parsed.reviews ||= [];
    parsed.news ||= [];
    parsed.users ||= [];
    parsed.session ||= null;
    return parsed;
  } catch (error) {
    console.warn(error);
    return seedState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatMoney(value) {
  return new Intl.NumberFormat("vi-VN").format(value) + "đ";
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN").format(new Date(value.length === 10 ? `${value}T00:00:00` : value));
}

function getCurrentUser() {
  return state.session;
}

function isAdmin() {
  return getCurrentUser()?.role === "admin";
}

function isStudent() {
  return getCurrentUser()?.role === "student";
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function ensureAdminPassword() {
  if (!state.adminPasswordHash) {
    state.adminPasswordHash = await sha256(DEFAULT_ADMIN_PASSWORD);
    saveState();
  }
}

function toast(message, type = "success") {
  const container = document.getElementById("toast-container");
  const element = document.createElement("div");
  element.className = `rounded-xl border p-4 font-semibold shadow-lg ${type === "error" ? "border-berry-400 bg-berry-100 text-berry-950" : "border-berry-300 bg-white text-berry-900"}`;
  element.textContent = message;
  container.append(element);
  setTimeout(() => element.remove(), 3800);
}

function icon(name, classes = "h-5 w-5") {
  return `<i data-lucide="${name}" class="${classes}"></i>`;
}

function sidebar() {
  const user = getCurrentUser();
  const categories = LIBRARY_CATEGORIES.map(category => {
    const count = state.books.filter(book => book.category === category.name).length;
    return `<button class="nav-link justify-between text-sm w-full" data-action="category" data-category="${escapeHtml(category.name)}">
      <span class="truncate">${escapeHtml(category.name)}</span><span class="rounded-full bg-white px-2 py-0.5 text-xs">${count}</span>
    </button>`;
  }).join("");

  const links = isAdmin()
    ? [
      ["circulation", "repeat-2", "Lưu thông & duyệt"],
      ["inventory", "library", "Quản lý kho sách"],
      ["reports", "chart-no-axes-column-increasing", "Thống kê & báo cáo"],
      ["news", "megaphone", "Tin tức & tài khoản"],
    ].map(([tab, lucide, label]) => `<button class="nav-link w-full ${ui.adminTab === tab ? "active" : ""}" data-action="admin-tab" data-tab="${tab}">${icon(lucide)}${label}</button>`).join("")
    : `
      <button class="nav-link w-full ${ui.page === "library" ? "active" : ""}" data-action="page" data-page="library">${icon("library")}Thư viện</button>
      <button class="nav-link w-full ${ui.page === "history" ? "active" : ""}" data-action="page" data-page="history">${icon("history")}Lịch sử & cảnh báo</button>
      <button class="nav-link w-full ${ui.page === "news" ? "active" : ""}" data-action="page" data-page="news">${icon("calendar-days")}Tin tức & sự kiện</button>
      <div class="pb-1 pt-4 px-3 text-xs font-extrabold uppercase tracking-wide text-berry-700">Mục lục chuyên ngành</div>
      ${categories}`;

  return `
    <aside class="md:fixed md:inset-y-0 md:left-0 md:w-72 bg-berry-100 border-b md:border-b-0 md:border-r border-berry-300 p-5 md:overflow-y-auto">
      <div class="mb-7 flex items-center gap-3">
        <span class="rounded-2xl bg-white border border-berry-400 p-3 text-berry-700">${icon("book-open-check")}</span>
        <span><strong class="block text-lg text-berry-950">Thư viện KH&CNGD</strong><small class="text-berry-900">Đại học Bách khoa Hà Nội</small></span>
      </div>
      <div class="mb-5 break-all rounded-xl bg-white/80 p-3">
        <small class="block mb-1 text-berry-700">Tài khoản đang đăng nhập</small>
        <strong class="text-sm">${escapeHtml(user.email)}</strong>
        <span class="mt-2 inline-block rounded-full bg-berry-100 px-2 py-1 text-xs font-bold">${isAdmin() ? "Thủ thư" : "Sinh viên"}</span>
      </div>
      <nav class="space-y-1">${links}</nav>
      <button class="mt-6 flex w-full items-center gap-3 rounded-xl px-3 py-2 font-semibold text-berry-900 hover:bg-white" data-action="logout">${icon("log-out")}Đăng xuất</button>
    </aside>`;
}

function shell(content) {
  app.innerHTML = `<div class="min-h-screen md:flex">${sidebar()}<main class="min-w-0 flex-1 p-4 md:ml-72 md:p-8">${content}</main></div>`;
  lucide.createIcons();
}

function loginView() {
  app.innerHTML = `
    <main class="min-h-screen p-4">
      <div class="mx-auto flex min-h-[calc(100vh-2rem)] max-w-lg items-center">
        <section class="panel w-full p-7 sm:p-10">
          <div class="mb-7 text-center">
            <div class="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-berry-100 text-berry-700">${icon("book-open-check", "h-8 w-8")}</div>
            <h1 class="text-2xl font-extrabold text-berry-950">Thư viện KH&CNGD</h1>
            <p class="mt-2 leading-7 text-berry-900">Hệ thống Quản lý Mượn Trả Sách<br>Khoa Khoa học và Công nghệ Giáo dục</p>
          </div>
          <form id="login-form" class="space-y-4">
            <label class="block font-semibold">Email HUST
              <input class="field mt-1" id="login-email" type="email" autocomplete="username" required placeholder="mssv@sis.hust.edu.vn">
            </label>
            <div id="admin-password-wrap" class="hidden">
              <label class="block font-semibold">Mật khẩu Thủ thư
                <input class="field mt-1" id="admin-password" type="password" autocomplete="current-password" placeholder="Nhập mật khẩu quản trị">
              </label>
            </div>
            <button id="login-submit" class="btn-primary w-full rounded-xl px-4 py-3" type="submit">Gửi mã xác nhận OTP</button>
          </form>
          <div class="mt-5 rounded-xl border border-berry-300 bg-berry-50 p-4 text-xs leading-5 text-berry-800">
            <strong>Thông tin lưu trữ:</strong> dữ liệu được lưu trên trình duyệt này bằng localStorage. Đây là ứng dụng tĩnh; quyền truy cập và bảo mật không tương đương hệ thống máy chủ.
          </div>
        </section>
      </div>
    </main>`;
  lucide.createIcons();

  const emailInput = document.getElementById("login-email");
  const adminWrap = document.getElementById("admin-password-wrap");
  const submit = document.getElementById("login-submit");
  const updateMode = () => {
    const admin = emailInput.value.trim().toLowerCase() === ADMIN_EMAIL;
    adminWrap.classList.toggle("hidden", !admin);
    submit.textContent = admin ? "Đăng nhập Thủ thư" : "Gửi mã xác nhận OTP";
  };
  emailInput.addEventListener("input", updateMode);
  document.getElementById("login-form").addEventListener("submit", handleLogin);
}

async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  if (email === ADMIN_EMAIL) {
    await ensureAdminPassword();
    const password = document.getElementById("admin-password").value;
    if (await sha256(password) !== state.adminPasswordHash) {
      toast("Mật khẩu Thủ thư không chính xác.", "error");
      return;
    }
    state.session = { email, role: "admin" };
    saveState();
    ui.page = "admin";
    render();
    return;
  }
  if (!email.endsWith("@sis.hust.edu.vn") || email === ADMIN_EMAIL) {
    toast("Vui lòng dùng email sinh viên Bách khoa có đuôi @sis.hust.edu.vn.", "error");
    return;
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  ui.pendingOtp = code;
  ui.pendingOtpEmail = email;
  document.getElementById("otp-code").textContent = code;
  document.getElementById("otp-input").value = "";
  document.getElementById("otp-error").classList.add("hidden");
  otpDialog.showModal();
}

function confirmOtp() {
  const input = document.getElementById("otp-input").value.trim();
  if (!/^\d{6}$/.test(input) || input !== ui.pendingOtp) {
    const error = document.getElementById("otp-error");
    error.textContent = "Mã OTP không chính xác.";
    error.classList.remove("hidden");
    return;
  }
  if (!state.users.some(user => user.email === ui.pendingOtpEmail)) {
    state.users.push({ email: ui.pendingOtpEmail, role: "student" });
  }
  state.session = { email: ui.pendingOtpEmail, role: "student" };
  saveState();
  ui.pendingOtp = null;
  otpDialog.close();
  ui.page = "library";
  render();
}

function activeLoans(email) {
  return state.loans.filter(loan => loan.email === email && ["pending", "borrowed"].includes(loan.status));
}

function fineFor(loan) {
  if (!loan.dueDate) return 0;
  const due = new Date(`${loan.dueDate}T00:00:00`);
  const end = loan.status === "returned" && loan.returnedAt ? new Date(loan.returnedAt) : new Date();
  return Math.max(0, Math.floor((end.setHours(0, 0, 0, 0) - due.getTime()) / 86400000)) * FINE_PER_DAY;
}

function bookCard(book) {
  const reviews = state.reviews.filter(review => review.bookId === book.id);
  const average = reviews.length ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1) : "Chưa có";
  return `
    <article class="panel flex flex-col p-5">
      <div class="mb-3 flex items-start justify-between gap-2">
        <span class="rounded-full bg-berry-100 px-3 py-1 text-xs font-extrabold text-berry-800">${escapeHtml(book.code)}</span>
        <span class="text-sm font-bold text-berry-700">${book.available ? `Còn ${book.available}` : "Đang hết"}</span>
      </div>
      <h3 class="text-lg font-extrabold leading-7 text-berry-950">${escapeHtml(book.title)}</h3>
      <p class="mt-2 text-sm text-berry-800">Tác giả: ${escapeHtml(book.author)}</p>
      <p class="mt-1 text-sm text-berry-800">Vị trí: ${escapeHtml(book.shelf)} · Tổng ${book.total} cuốn</p>
      <p class="mt-2 text-sm text-berry-700">★ ${average} · ${reviews.length} đánh giá</p>
      <div class="mt-auto flex flex-wrap gap-2 pt-5">
        <button class="rounded-xl border border-berry-400 px-3 py-2 text-sm font-bold text-berry-800 hover:bg-berry-50" data-action="detail" data-id="${book.id}">Xem chi tiết & Đọc thử</button>
        <button class="btn-primary rounded-xl px-3 py-2 text-sm" data-action="borrow" data-id="${book.id}" ${book.available < 1 ? "disabled" : ""}>Đăng ký mượn</button>
      </div>
    </article>`;
}

function libraryView() {
  let books = state.books.filter(book => {
    const query = ui.libraryQuery.toLowerCase();
    const matchesQuery = !query || [book.title, book.author, book.code].some(value => value.toLowerCase().includes(query));
    const matchesCategory = !ui.category || book.category === ui.category;
    const matchesAvailability = !ui.availability || (ui.availability === "available" ? book.available > 0 : book.available === 0);
    return matchesQuery && matchesCategory && matchesAvailability;
  });
  const perPage = 30;
  const pages = Math.max(1, Math.ceil(books.length / perPage));
  ui.libraryPage = Math.min(ui.libraryPage, pages);
  const pageBooks = books.slice((ui.libraryPage - 1) * perPage, ui.libraryPage * perPage);
  const grouped = pageBooks.reduce((map, book) => {
    (map[book.category] ||= []).push(book);
    return map;
  }, {});

  const favorite = state.loans
    .filter(loan => loan.email === getCurrentUser().email && ["borrowed", "returned"].includes(loan.status))
    .map(loan => state.books.find(book => book.id === loan.bookId)?.category)
    .filter(Boolean)
    .reduce((counts, category) => {
      counts[category] = (counts[category] || 0) + 1;
      return counts;
    }, {});
  const favoriteCategory = Object.entries(favorite).sort((a, b) => b[1] - a[1])[0]?.[0];
  const suggestions = state.books
    .filter(book => !favoriteCategory || book.category === favoriteCategory)
    .sort((a, b) => b.available - a.available || a.title.localeCompare(b.title, "vi"))
    .slice(0, 3);

  shell(`
    <div class="mx-auto max-w-7xl">
      <header class="mb-6">
        <p class="font-bold text-berry-700">KH&CNGD · ĐẠI HỌC BÁCH KHOA HÀ NỘI</p>
        <h1 class="mt-1 text-3xl font-extrabold text-berry-950">Khám phá thư viện</h1>
        <p class="mt-2 text-berry-900">Tra cứu, đọc thử và đăng ký mượn tài liệu học tập.</p>
      </header>
      <div class="panel mb-7 grid gap-3 p-4 md:grid-cols-[1fr_15rem_12rem_auto]">
        <input id="library-search" class="field" type="search" value="${escapeHtml(ui.libraryQuery)}" placeholder="Tìm tên sách, tác giả hoặc mã sách">
        <select id="library-category" class="field"><option value="">Tất cả chuyên ngành</option>${LIBRARY_CATEGORIES.map(category => `<option value="${escapeHtml(category.name)}" ${ui.category === category.name ? "selected" : ""}>${escapeHtml(category.name)}</option>`).join("")}</select>
        <select id="library-availability" class="field"><option value="">Mọi tình trạng</option><option value="available" ${ui.availability === "available" ? "selected" : ""}>Còn sách</option><option value="unavailable" ${ui.availability === "unavailable" ? "selected" : ""}>Đang hết</option></select>
        <button class="btn-primary rounded-xl px-5 py-2" data-action="apply-library-filter">Tìm sách</button>
      </div>
      ${Object.entries(grouped).map(([category, categoryBooks]) => `
        <section class="mb-9">
          <div class="mb-4 flex items-center justify-between gap-3"><h2 class="text-xl font-extrabold text-berry-900">${escapeHtml(category)}</h2><span class="rounded-full bg-berry-100 px-3 py-1 text-sm font-bold">${categoryBooks.length} đầu sách</span></div>
          <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">${categoryBooks.map(bookCard).join("")}</div>
        </section>`).join("") || `<div class="panel p-8 text-center"><h2 class="text-xl font-bold">Không tìm thấy đầu sách</h2><p class="mt-2">Thử thay đổi từ khóa hoặc bộ lọc.</p></div>`}
      ${books.length ? `<div class="panel mb-8 flex flex-wrap items-center justify-between gap-3 p-4"><span>Trang ${ui.libraryPage}/${pages} · ${books.length} đầu sách phù hợp</span><div class="flex gap-2">${ui.libraryPage > 1 ? `<button class="rounded-xl border border-berry-400 px-4 py-2 font-bold" data-action="library-page" data-page="${ui.libraryPage - 1}">Trang trước</button>` : ""}${ui.libraryPage < pages ? `<button class="btn-primary rounded-xl px-4 py-2" data-action="library-page" data-page="${ui.libraryPage + 1}">Trang sau</button>` : ""}</div></div>` : ""}
      <section class="mt-10">
        <h2 class="mb-2 text-2xl font-extrabold text-berry-950">Gợi ý sách dành cho bạn</h2>
        <p class="mb-4 text-berry-800">Dựa trên chuyên ngành bạn thường mượn.</p>
        <div class="grid gap-4 md:grid-cols-3">${suggestions.map(book => `<button class="panel p-5 text-left hover:-translate-y-0.5" data-action="detail" data-id="${book.id}"><span class="text-xs font-bold text-berry-700">${escapeHtml(book.category)} · ${escapeHtml(book.code)}</span><h3 class="mt-2 font-extrabold">${escapeHtml(book.title)}</h3><p class="mt-2 text-sm">${escapeHtml(book.author)}</p></button>`).join("")}</div>
      </section>
    </div>`);
}

function borrowBook(bookId) {
  const book = state.books.find(item => item.id === bookId);
  const email = getCurrentUser().email;
  const active = activeLoans(email);
  if (!book) return;
  if (active.length >= MAX_ACTIVE_LOANS) {
    toast("Mỗi độc giả được giữ tối đa 3 phiếu mượn đang xử lý.", "error");
    return;
  }
  if (active.some(loan => loan.bookId === bookId)) {
    toast("Bạn đã có phiếu mượn hoặc đang mượn đầu sách này.", "error");
    return;
  }
  if (book.available < 1) {
    toast("Sách hiện không còn bản có thể mượn.", "error");
    return;
  }
  book.available -= 1;
  state.loans.push({
    id: nextId(state.loans),
    email,
    bookId,
    status: "pending",
    requestedAt: new Date().toISOString(),
    borrowedAt: null,
    dueDate: null,
    returnedAt: null,
  });
  saveState();
  toast("Đã gửi đăng ký mượn và giữ một bản sách.");
  render();
}

function nextId(items) {
  return Math.max(0, ...items.map(item => item.id || 0)) + 1;
}

function showBookDetail(bookId) {
  const book = state.books.find(item => item.id === bookId);
  if (!book) return;
  const reviews = state.reviews.filter(review => review.bookId === bookId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const average = reviews.length ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1) : "Chưa có";
  document.getElementById("book-dialog-content").innerHTML = `
    <div class="flex items-start justify-between gap-4 border-b border-berry-200 p-5">
      <div><p class="text-sm font-bold text-berry-700">${escapeHtml(book.code)} · ${escapeHtml(book.category)}</p><h2 class="mt-1 text-xl font-extrabold">${escapeHtml(book.title)}</h2></div>
      <button type="button" class="rounded-lg p-2 hover:bg-berry-100" data-close-dialog="book-dialog" aria-label="Đóng">${icon("x")}</button>
    </div>
    <div class="max-h-[70vh] space-y-4 overflow-y-auto p-5">
      <p><strong>Tác giả:</strong> ${escapeHtml(book.author)} · <strong>Kệ:</strong> ${escapeHtml(book.shelf)} · <strong>Kho:</strong> ${book.available}/${book.total} (hư hỏng: ${book.damaged})</p>
      <div><h3 class="font-bold">Tóm tắt nội dung</h3><p class="mt-1 leading-7">${escapeHtml(book.summary)}</p></div>
      <div><h3 class="font-bold">Mục lục</h3><ol class="mt-1 list-inside list-decimal space-y-1">${book.chapters.map(chapter => `<li>${escapeHtml(chapter)}</li>`).join("")}</ol></div>
      <div><h3 class="font-bold">Đọc thử</h3><p class="mt-1 whitespace-pre-line leading-7">${escapeHtml(book.excerpt)}</p></div>
      <div><h3 class="font-bold">Đánh giá · ★ ${average} (${reviews.length})</h3>
        ${reviews.slice(0, 5).map(review => `<div class="mt-2 rounded-xl bg-berry-50 p-3"><strong>${escapeHtml(review.email)}</strong> · ${"★".repeat(review.rating)}<p class="mt-1">${escapeHtml(review.comment)}</p></div>`).join("") || `<p class="mt-1 text-berry-700">Chưa có đánh giá.</p>`}
      </div>
      ${isStudent() ? `<div class="rounded-xl border border-berry-200 p-4"><h3 class="font-bold">Gửi đánh giá của bạn</h3><div class="mt-3 grid gap-3 sm:grid-cols-[9rem_1fr_auto]"><select id="review-rating" class="field"><option value="">Chọn sao</option>${[5,4,3,2,1].map(rating => `<option value="${rating}">${rating} sao</option>`).join("")}</select><input id="review-comment" class="field" maxlength="1000" placeholder="Bình luận"><button class="btn-primary rounded-xl px-4 py-2" data-action="review" data-id="${book.id}">Gửi</button></div></div>` : ""}
    </div>`;
  lucide.createIcons();
  bookDialog.showModal();
}

function submitReview(bookId) {
  const rating = Number(document.getElementById("review-rating").value);
  const comment = document.getElementById("review-comment").value.trim();
  if (!rating || rating < 1 || rating > 5 || !comment) {
    toast("Vui lòng chọn sao và nhập bình luận.", "error");
    return;
  }
  const existing = state.reviews.find(review => review.bookId === bookId && review.email === getCurrentUser().email);
  if (existing) {
    existing.rating = rating;
    existing.comment = comment;
    existing.createdAt = new Date().toISOString();
  } else {
    state.reviews.push({ id: nextId(state.reviews), bookId, email: getCurrentUser().email, rating, comment, createdAt: new Date().toISOString() });
  }
  saveState();
  toast("Đã lưu đánh giá.");
  showBookDetail(bookId);
}

function historyView() {
  const email = getCurrentUser().email;
  const loans = state.loans.filter(loan => loan.email === email).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const warnings = loans.filter(loan => loan.status === "borrowed" && loan.dueDate && (new Date(`${loan.dueDate}T00:00:00`) - new Date(new Date().toISOString().slice(0, 10))) / 86400000 < 3);
  const active = loans.filter(loan => ["pending", "borrowed"].includes(loan.status));
  const returned = loans.filter(loan => loan.status === "returned");
  const card = loan => {
    const book = state.books.find(item => item.id === loan.bookId);
    return `<article class="panel p-5"><div class="flex flex-wrap justify-between gap-2"><h3 class="text-lg font-extrabold">${escapeHtml(book?.title || "Sách đã xóa")}</h3><span class="rounded-full bg-berry-100 px-3 py-1 text-sm font-bold">${loan.status === "pending" ? "Chờ duyệt" : "Đang mượn"}</span></div>
      <p class="mt-2">${escapeHtml(book?.code || "—")} · ${escapeHtml(book?.author || "—")} · Kệ ${escapeHtml(book?.shelf || "—")}</p>
      ${loan.status === "borrowed" ? `<p class="mt-2">Hạn trả: <strong>${formatDate(loan.dueDate)}</strong></p>${fineFor(loan) ? `<p class="mt-1 font-bold text-berry-700">Phí quá hạn hiện tại: ${formatMoney(fineFor(loan))}. Nộp trực tiếp tại quầy.</p>` : ""}` : `<p class="mt-2 text-sm text-berry-700">Đăng ký lúc ${formatDate(loan.requestedAt)}</p><button class="mt-4 rounded-xl border border-berry-400 px-4 py-2 font-bold text-berry-800" data-action="cancel" data-id="${loan.id}">Hủy phiếu</button>`}
    </article>`;
  };
  shell(`
    <div class="mx-auto max-w-7xl">
      <header class="mb-6"><p class="font-bold text-berry-700">TÀI KHOẢN ĐỘC GIẢ</p><h1 class="mt-1 text-3xl font-extrabold text-berry-950">Lịch sử & thông báo</h1></header>
      ${warnings.length ? `<section class="mb-6 space-y-3">${warnings.map(loan => {
        const book = state.books.find(item => item.id === loan.bookId);
        const remaining = Math.ceil((new Date(`${loan.dueDate}T00:00:00`) - new Date()) / 86400000);
        return `<div class="rounded-2xl border border-berry-400 bg-berry-100 p-4"><p class="font-extrabold">${remaining < 0 ? `Sách “${escapeHtml(book?.title)}” đã quá hạn ${Math.abs(remaining)} ngày.` : `Sách “${escapeHtml(book?.title)}” còn ${remaining} ngày đến hạn.`}</p><p class="mt-1">Phí quá hạn: ${formatMoney(fineFor(loan))} (5.000đ/ngày). Nộp trực tiếp tại quầy khi trả sách.</p></div>`;
      }).join("")}</section>` : ""}
      <section class="mb-8"><h2 class="mb-4 text-2xl font-extrabold text-berry-900">Đang mượn / chờ duyệt</h2><div class="grid gap-4 md:grid-cols-2">${active.map(card).join("") || `<div class="panel p-5 text-berry-700">Bạn không có phiếu mượn đang xử lý.</div>`}</div></section>
      <section><h2 class="mb-4 text-2xl font-extrabold text-berry-900">Sách đã trả</h2>${returned.length ? `<div class="overflow-x-auto panel"><table class="w-full min-w-[42rem] text-left"><thead class="bg-berry-100"><tr><th class="p-3">Đầu sách</th><th class="p-3">Mã sách</th><th class="p-3">Ngày trả</th><th class="p-3">Phí quá hạn</th></tr></thead><tbody>${returned.map(loan => {
        const book = state.books.find(item => item.id === loan.bookId);
        return `<tr class="border-t border-berry-100"><td class="p-3 font-semibold">${escapeHtml(book?.title || "Sách đã xóa")}</td><td class="p-3">${escapeHtml(book?.code || "—")}</td><td class="p-3">${formatDate(loan.returnedAt)}</td><td class="p-3">${formatMoney(fineFor(loan))}</td></tr>`;
      }).join("")}</tbody></table></div>` : `<div class="panel p-5 text-berry-700">Chưa có sách đã trả.</div>`}</section>
    </div>`);
}

function cancelLoan(loanId) {
  const loan = state.loans.find(item => item.id === loanId && item.email === getCurrentUser().email && item.status === "pending");
  if (!loan) return;
  const book = state.books.find(item => item.id === loan.bookId);
  if (book) book.available += 1;
  loan.status = "cancelled";
  saveState();
  toast("Đã hủy phiếu chờ duyệt.");
  render();
}

function newsView() {
  shell(`
    <div class="mx-auto max-w-5xl">
      <header class="mb-6"><p class="font-bold text-berry-700">CẬP NHẬT TỪ THƯ VIỆN</p><h1 class="mt-1 text-3xl font-extrabold text-berry-950">Tin tức & Sự kiện</h1></header>
      <div class="space-y-4">${state.news.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(item => `<article class="panel p-6"><div class="flex flex-wrap items-center justify-between gap-2"><span class="rounded-full bg-berry-100 px-3 py-1 text-sm font-bold text-berry-800">${escapeHtml(item.kind)}</span><time class="text-sm text-berry-700">${formatDate(item.createdAt)}</time></div><h2 class="mt-3 text-xl font-extrabold">${escapeHtml(item.title)}</h2><p class="mt-2 whitespace-pre-line leading-7">${escapeHtml(item.body)}</p></article>`).join("") || `<div class="panel p-8 text-center">Chưa có thông báo mới.</div>`}</div>
    </div>`);
}

function adminStats() {
  const borrowed = state.loans.filter(loan => loan.status === "borrowed").length;
  const pending = state.loans.filter(loan => loan.status === "pending").length;
  const overdue = state.loans.filter(loan => loan.status === "borrowed" && loan.dueDate && loan.dueDate < todayISO()).length;
  return [
    ["Tổng đầu sách", state.books.length, "library"],
    ["Sách đang mượn", borrowed, "book-open"],
    ["Phiếu chờ duyệt", pending, "clock-3"],
    ["Phiếu quá hạn", overdue, "triangle-alert"],
  ];
}

function adminView() {
  const stats = adminStats();
  const tabButtons = [
    ["circulation", "Lưu thông & duyệt"],
    ["inventory", "Quản lý kho sách"],
    ["reports", "Thống kê & báo cáo"],
    ["news", "Tin tức & tài khoản"],
  ].map(([tab, label]) => `<button class="rounded-xl border px-4 py-2 font-bold ${ui.adminTab === tab ? "tab-active" : "border-berry-300 bg-white text-berry-800"}" data-action="admin-tab" data-tab="${tab}">${label}</button>`).join("");
  const content = {
    circulation: circulationTab(),
    inventory: inventoryTab(),
    reports: reportsTab(),
    news: newsAdminTab(),
  }[ui.adminTab];
  shell(`
    <div class="mx-auto max-w-7xl">
      <header class="mb-6"><p class="font-bold text-berry-700">BẢNG ĐIỀU KHIỂN THỦ THƯ</p><h1 class="mt-1 text-3xl font-extrabold text-berry-950">Quản trị thư viện</h1></header>
      <section class="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">${stats.map(([label, value, lucide]) => `<article class="panel flex items-center gap-4 p-5"><span class="rounded-xl bg-berry-100 p-3 text-berry-700">${icon(lucide)}</span><div><p class="text-sm font-semibold text-berry-700">${label}</p><p class="text-2xl font-extrabold text-berry-950">${value}</p></div></article>`).join("")}</section>
      <nav class="mb-6 flex flex-wrap gap-2">${tabButtons}</nav>${content}
    </div>`);
  if (ui.adminTab === "reports") requestAnimationFrame(renderCharts);
}

function circulationTab() {
  const pending = state.loans.filter(loan => loan.status === "pending");
  const borrowed = state.loans.filter(loan => loan.status === "borrowed");
  const row = loan => {
    const book = state.books.find(item => item.id === loan.bookId);
    return `<div class="flex flex-wrap items-center justify-between gap-3 border-b border-berry-100 p-4"><div><p class="font-bold">${escapeHtml(book?.title || "Sách đã xóa")}</p><p class="mt-1 text-sm">${escapeHtml(book?.code || "—")} · ${escapeHtml(loan.email)}${loan.dueDate ? ` · Hạn ${formatDate(loan.dueDate)}` : ""}</p></div><button class="btn-primary rounded-xl px-4 py-2" data-action="${loan.status === "pending" ? "approve" : "return"}" data-id="${loan.id}">${loan.status === "pending" ? "Duyệt mượn" : "Xác nhận trả"}</button></div>`;
  };
  return `
    <section class="panel mb-6 p-5"><h2 class="text-xl font-extrabold">Giao dịch nhanh tại quầy</h2><p class="mt-1 text-sm text-berry-700">Nhập email độc giả và mã sách; cho mượn có hạn trả 14 ngày.</p>
      <div class="mt-4 grid gap-3 md:grid-cols-[1fr_12rem_12rem_auto]"><input id="quick-email" class="field" type="email" placeholder="Email độc giả"><input id="quick-code" class="field uppercase" placeholder="Mã sách"><select id="quick-action" class="field"><option value="borrow">Cho mượn</option><option value="return">Nhận trả</option></select><button class="btn-primary rounded-xl px-5 py-2" data-action="quick-transaction">Ghi giao dịch</button></div>
    </section>
    <section class="grid gap-5 xl:grid-cols-2">
      <article class="panel overflow-hidden"><div class="border-b border-berry-200 p-5"><h2 class="text-xl font-extrabold">Phiếu chờ duyệt (${pending.length})</h2></div>${pending.map(row).join("") || `<p class="p-5 text-berry-700">Không có phiếu chờ duyệt.</p>`}</article>
      <article class="panel overflow-hidden"><div class="border-b border-berry-200 p-5"><h2 class="text-xl font-extrabold">Đang mượn (${borrowed.length})</h2></div>${borrowed.map(row).join("") || `<p class="p-5 text-berry-700">Không có sách đang mượn.</p>`}</article>
    </section>`;
}

function approveLoan(loanId) {
  const loan = state.loans.find(item => item.id === loanId && item.status === "pending");
  if (!loan) return;
  loan.status = "borrowed";
  loan.borrowedAt = new Date().toISOString();
  loan.dueDate = addDays(14);
  saveState();
  toast("Đã duyệt mượn; hạn trả sau 14 ngày.");
  render();
}

function returnLoan(loanId) {
  const loan = state.loans.find(item => item.id === loanId && item.status === "borrowed");
  if (!loan) return;
  const book = state.books.find(item => item.id === loan.bookId);
  if (book) book.available += 1;
  const fine = fineFor(loan);
  loan.status = "returned";
  loan.returnedAt = new Date().toISOString();
  saveState();
  toast(`Đã xác nhận trả sách. Phí quá hạn: ${formatMoney(fine)}; nộp tại quầy.`);
  render();
}

function quickTransaction() {
  const email = document.getElementById("quick-email").value.trim().toLowerCase();
  const code = document.getElementById("quick-code").value.trim().toUpperCase();
  const action = document.getElementById("quick-action").value;
  const book = state.books.find(item => item.code === code);
  if (!state.users.some(user => user.email === email && user.role === "student") || !book) {
    toast("Không tìm thấy độc giả hoặc mã sách.", "error");
    return;
  }
  if (action === "borrow") {
    const active = activeLoans(email);
    if (active.length >= MAX_ACTIVE_LOANS || active.some(loan => loan.bookId === book.id) || book.available < 1) {
      toast("Không thể cho mượn: hết sách, phiếu trùng hoặc đã đủ 3 cuốn.", "error");
      return;
    }
    book.available -= 1;
    state.loans.push({ id: nextId(state.loans), email, bookId: book.id, status: "borrowed", requestedAt: new Date().toISOString(), borrowedAt: new Date().toISOString(), dueDate: addDays(14), returnedAt: null });
    toast("Đã cho mượn trực tiếp, hạn trả 14 ngày.");
  } else {
    const loan = state.loans.filter(item => item.email === email && item.bookId === book.id && item.status === "borrowed").sort((a, b) => b.borrowedAt.localeCompare(a.borrowedAt))[0];
    if (!loan) {
      toast("Không tìm thấy phiếu đang mượn.", "error");
      return;
    }
    const fine = fineFor(loan);
    book.available += 1;
    loan.status = "returned";
    loan.returnedAt = new Date().toISOString();
    toast(`Đã nhận trả sách. Phí quá hạn: ${formatMoney(fine)}.`);
  }
  saveState();
  render();
}

function inventoryTab() {
  const query = ui.adminQuery.toLowerCase();
  const filtered = state.books.filter(book => !query || [book.title, book.author, book.code].some(value => value.toLowerCase().includes(query)));
  const perPage = 30;
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  ui.adminPage = Math.min(ui.adminPage, pages);
  const books = filtered.slice((ui.adminPage - 1) * perPage, ui.adminPage * perPage);
  return `
    <section class="panel mb-6 p-5"><div class="flex flex-wrap items-center justify-between gap-3"><div><h2 class="text-xl font-extrabold">Kho sách</h2><p class="text-sm text-berry-700">${state.books.length} đầu sách · Trang ${ui.adminPage}/${pages}</p></div><div class="flex gap-2"><input id="admin-search" class="field min-w-56" value="${escapeHtml(ui.adminQuery)}" placeholder="Tìm tên, tác giả, mã sách"><button class="btn-primary rounded-xl px-4" data-action="admin-search">Tìm</button><button class="rounded-xl border border-berry-400 px-4 font-bold text-berry-800" data-action="add-book">Thêm sách</button></div></div>
      <div class="mt-4 overflow-x-auto"><table class="w-full min-w-[58rem] text-left text-sm"><thead class="bg-berry-100"><tr><th class="p-3">Mã / Tên sách</th><th class="p-3">Chuyên ngành</th><th class="p-3">Kho</th><th class="p-3">Hư hỏng</th><th class="p-3">Kệ</th><th class="p-3">Thao tác</th></tr></thead><tbody>${books.map(book => `<tr class="border-t border-berry-100"><td class="p-3"><strong>${escapeHtml(book.code)}</strong><br>${escapeHtml(book.title)}</td><td class="p-3">${escapeHtml(book.category)}</td><td class="p-3">${book.available}/${book.total}</td><td class="p-3">${book.damaged}</td><td class="p-3">${escapeHtml(book.shelf)}</td><td class="p-3"><div class="flex gap-2"><button class="rounded-lg border border-berry-400 px-3 py-1 font-bold" data-action="edit-book" data-id="${book.id}">Sửa</button><button class="rounded-lg border border-berry-400 px-3 py-1 font-bold text-berry-700" data-action="delete-book" data-id="${book.id}">Xóa</button></div></td></tr>`).join("") || `<tr><td colspan="6" class="p-5">Không tìm thấy đầu sách.</td></tr>`}</tbody></table></div>
      <div class="mt-4 flex justify-between">${ui.adminPage > 1 ? `<button class="rounded-xl border border-berry-300 px-4 py-2 font-bold" data-action="admin-page" data-page="${ui.adminPage - 1}">Trang trước</button>` : "<span></span>"}${ui.adminPage < pages ? `<button class="rounded-xl border border-berry-300 px-4 py-2 font-bold" data-action="admin-page" data-page="${ui.adminPage + 1}">Trang sau</button>` : ""}</div>
    </section>`;
}

function openBookForm(bookId = null) {
  const form = document.getElementById("book-form");
  form.reset();
  const categorySelect = form.elements.category;
  categorySelect.innerHTML = LIBRARY_CATEGORIES.map(category => `<option value="${escapeHtml(category.name)}">${escapeHtml(category.name)}</option>`).join("");
  const book = bookId ? state.books.find(item => item.id === bookId) : null;
  document.getElementById("book-form-title").textContent = book ? `Sửa ${book.code}` : "Thêm đầu sách";
  form.elements.id.value = book?.id || "";
  if (book) {
    ["code", "title", "author", "category", "total", "available", "damaged", "shelf", "summary", "excerpt"].forEach(name => { form.elements[name].value = book[name]; });
    form.elements.chapters.value = book.chapters.join("\n");
  }
  bookFormDialog.showModal();
}

function saveBook(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  const total = Number(data.total);
  const available = Number(data.available);
  const damaged = Number(data.damaged);
  if (!data.code || !data.title || !data.author || !data.category || !data.shelf || !data.summary || !data.chapters || !data.excerpt) {
    toast("Vui lòng nhập đủ thông tin.", "error");
    return;
  }
  if (total < 1 || available < 0 || damaged < 0 || available + damaged > total) {
    toast("Số khả dụng và hư hỏng không được vượt tổng số lượng.", "error");
    return;
  }
  const reserved = data.id
    ? state.loans.filter(loan => loan.bookId === Number(data.id) && ["pending", "borrowed"].includes(loan.status)).length
    : 0;
  if (available + damaged + reserved > total) {
    toast("Số lượng khả dụng, hư hỏng và đang mượn không thể vượt tổng số lượng.", "error");
    return;
  }
  const duplicate = state.books.find(book => book.code.toLowerCase() === data.code.trim().toLowerCase() && String(book.id) !== data.id);
  if (duplicate) {
    toast("Mã sách đã tồn tại.", "error");
    return;
  }
  const payload = {
    code: data.code.trim().toUpperCase(),
    title: data.title.trim(),
    author: data.author.trim(),
    category: data.category,
    total,
    available,
    damaged,
    shelf: data.shelf.trim(),
    summary: data.summary.trim(),
    chapters: data.chapters.split("\n").map(line => line.trim()).filter(Boolean),
    excerpt: data.excerpt.trim(),
  };
  if (data.id) {
    const book = state.books.find(item => item.id === Number(data.id));
    Object.assign(book, payload);
    toast("Đã cập nhật đầu sách.");
  } else {
    state.books.push({ id: nextId(state.books), ...payload });
    toast("Đã thêm đầu sách.");
  }
  saveState();
  bookFormDialog.close();
  render();
}

function deleteBook(bookId) {
  const active = state.loans.some(loan => loan.bookId === bookId && ["pending", "borrowed"].includes(loan.status));
  if (active) {
    toast("Không thể xóa sách đang có phiếu chờ duyệt hoặc đang mượn.", "error");
    return;
  }
  if (!confirm("Xóa đầu sách này khỏi kho?")) return;
  state.books = state.books.filter(book => book.id !== bookId);
  state.reviews = state.reviews.filter(review => review.bookId !== bookId);
  state.loans = state.loans.filter(loan => loan.bookId !== bookId);
  saveState();
  toast("Đã xóa đầu sách.");
  render();
}

function reportsTab() {
  const total = state.books.reduce((sum, book) => sum + book.total, 0);
  const damaged = state.books.reduce((sum, book) => sum + book.damaged, 0);
  const overdue = state.loans.filter(loan => loan.status === "borrowed" && loan.dueDate && loan.dueDate < todayISO());
  const top = state.books.map(book => ({ title: book.title, count: state.loans.filter(loan => loan.bookId === book.id).length })).sort((a, b) => b.count - a.count).slice(0, 8);
  return `
    <section class="grid gap-5 xl:grid-cols-2">
      <article class="panel p-5"><h2 class="text-xl font-extrabold">Lượt mượn và trả theo tháng</h2><canvas id="loan-chart" class="mt-4 max-h-80"></canvas></article>
      <article class="panel p-5"><h2 class="text-xl font-extrabold">Tỷ lệ hao hụt tài liệu</h2><p class="mt-2">Sách hư hỏng: <strong>${damaged}</strong> / ${total} bản (${total ? ((damaged / total) * 100).toFixed(1) : "0"}%).</p><canvas id="damage-chart" class="mx-auto mt-4 max-h-64 max-w-xs"></canvas></article>
      <article class="panel p-5"><h2 class="text-xl font-extrabold">Top sách được mượn nhiều</h2><canvas id="top-chart" class="mt-4 max-h-80"></canvas></article>
      <article class="panel p-5"><h2 class="text-xl font-extrabold">Độc giả có sách quá hạn</h2>${overdue.map(loan => {
        const book = state.books.find(item => item.id === loan.bookId);
        return `<div class="border-b border-berry-100 py-3"><strong>${escapeHtml(loan.email)}</strong><p class="text-sm">${escapeHtml(book?.title || "Sách đã xóa")} · Hạn ${formatDate(loan.dueDate)}</p></div>`;
      }).join("") || `<p class="mt-3 text-berry-700">Không có sách quá hạn.</p>`}</article>
    </section>`;
}

function renderCharts() {
  if (typeof Chart === "undefined") return;
  document.querySelectorAll("canvas").forEach(canvas => Chart.getChart(canvas)?.destroy());
  const monthly = {};
  state.loans.forEach(loan => {
    const month = loan.requestedAt.slice(0, 7);
    monthly[month] ||= { borrowed: 0, returned: 0 };
    monthly[month].borrowed += 1;
    if (loan.status === "returned") monthly[month].returned += 1;
  });
  const labels = Object.keys(monthly).sort().slice(-6);
  const borrowed = labels.map(month => monthly[month].borrowed);
  const returned = labels.map(month => monthly[month].returned);
  new Chart(document.getElementById("loan-chart"), { type: "bar", data: { labels, datasets: [{ label: "Lượt mượn", data: borrowed, backgroundColor: "#E11D48" }, { label: "Lượt trả", data: returned, backgroundColor: "#FDA4AF" }] }, options: { responsive: true, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
  const damaged = state.books.reduce((sum, book) => sum + book.damaged, 0);
  const total = state.books.reduce((sum, book) => sum + book.total, 0);
  new Chart(document.getElementById("damage-chart"), { type: "doughnut", data: { labels: ["Hư hỏng", "Còn sử dụng"], datasets: [{ data: [damaged, Math.max(0, total - damaged)], backgroundColor: ["#E11D48", "#FDA4AF"] }] } });
  const top = state.books.map(book => ({ title: book.title, count: state.loans.filter(loan => loan.bookId === book.id).length })).sort((a, b) => b.count - a.count).slice(0, 8);
  new Chart(document.getElementById("top-chart"), { type: "bar", data: { labels: top.map(item => item.title), datasets: [{ label: "Lượt mượn", data: top.map(item => item.count), backgroundColor: "#881337" }] }, options: { indexAxis: "y", responsive: true, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } });
}

function newsAdminTab() {
  return `
    <section class="grid gap-5 xl:grid-cols-2">
      <article class="panel p-5"><h2 class="text-xl font-extrabold">Đăng tin tức & sự kiện</h2>
        <div class="mt-4 space-y-3"><label class="block font-semibold">Loại tin<select id="news-kind" class="field mt-1"><option>Sách mới</option><option>Sự kiện</option><option>Hội thảo</option><option>Câu lạc bộ đọc sách</option><option>Thông báo</option></select></label><label class="block font-semibold">Tiêu đề<input id="news-title" class="field mt-1" maxlength="200"></label><label class="block font-semibold">Nội dung<textarea id="news-body" class="field mt-1 min-h-40"></textarea></label><button class="btn-primary rounded-xl px-5 py-3" data-action="post-news">Đăng bài</button></div>
        <h3 class="mt-6 font-bold">Tin đã đăng (${state.news.length})</h3>${state.news.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(item => `<div class="border-t border-berry-100 py-3"><span class="text-sm text-berry-700">${escapeHtml(item.kind)} · ${formatDate(item.createdAt)}</span><p class="font-bold">${escapeHtml(item.title)}</p></div>`).join("")}
      </article>
      <article class="panel p-5"><h2 class="text-xl font-extrabold">Đổi mật khẩu Thủ thư</h2>
        <div class="mt-4 space-y-3"><label class="block font-semibold">Mật khẩu hiện tại<input id="old-password" class="field mt-1" type="password"></label><label class="block font-semibold">Mật khẩu mới<input id="new-password" class="field mt-1" type="password" minlength="8"></label><label class="block font-semibold">Xác nhận mật khẩu mới<input id="confirm-password" class="field mt-1" type="password" minlength="8"></label><button class="btn-primary rounded-xl px-5 py-3" data-action="change-password">Đổi mật khẩu</button></div>
        <p class="mt-5 rounded-xl bg-berry-50 p-4 text-sm leading-6">Mật khẩu được lưu dưới dạng mã băm SHA-256 trong localStorage. Đây là cơ chế phù hợp cho demo tĩnh, không thay thế xác thực phía máy chủ.</p>
        <div class="mt-5 border-t border-berry-200 pt-5">
          <h3 class="font-bold">Dữ liệu ứng dụng</h3>
          <p class="mt-1 text-sm text-berry-700">Khôi phục lại 200 đầu sách mẫu và xóa toàn bộ thay đổi trên trình duyệt hiện tại.</p>
          <button class="mt-3 rounded-xl border border-berry-400 px-4 py-2 font-bold text-berry-800" data-action="reset-data">Khôi phục dữ liệu mẫu</button>
        </div>
      </article>
    </section>`;
}

async function changePassword() {
  await ensureAdminPassword();
  const oldPassword = document.getElementById("old-password").value;
  const newPassword = document.getElementById("new-password").value;
  const confirmPassword = document.getElementById("confirm-password").value;
  if (await sha256(oldPassword) !== state.adminPasswordHash) {
    toast("Mật khẩu hiện tại không chính xác.", "error");
    return;
  }
  if (newPassword.length < 8) {
    toast("Mật khẩu mới cần ít nhất 8 ký tự.", "error");
    return;
  }
  if (newPassword !== confirmPassword) {
    toast("Mật khẩu xác nhận không khớp.", "error");
    return;
  }
  state.adminPasswordHash = await sha256(newPassword);
  saveState();
  toast("Đã đổi mật khẩu Thủ thư.");
  render();
}

function postNews() {
  const title = document.getElementById("news-title").value.trim();
  const body = document.getElementById("news-body").value.trim();
  const kind = document.getElementById("news-kind").value;
  if (!title || !body) {
    toast("Vui lòng nhập tiêu đề và nội dung.", "error");
    return;
  }
  state.news.push({ id: nextId(state.news), title, body, kind, createdAt: new Date().toISOString() });
  saveState();
  toast("Đã đăng tin tức/sự kiện.");
  render();
}

function resetData() {
  if (!confirm("Khôi phục dữ liệu mẫu? Toàn bộ thay đổi, phiếu mượn và bình luận trong trình duyệt sẽ bị xóa.")) return;
  localStorage.removeItem(STORAGE_KEY);
  state = seedState();
  saveState();
  toast("Đã khôi phục dữ liệu mẫu.");
  render();
}

function render() {
  if (!getCurrentUser()) {
    loginView();
    return;
  }
  if (isAdmin()) {
    adminView();
  } else if (ui.page === "history") {
    historyView();
  } else if (ui.page === "news") {
    newsView();
  } else {
    libraryView();
  }
}

document.addEventListener("click", event => {
  const target = event.target.closest("[data-action], [data-close-dialog]");
  if (!target) return;
  if (target.dataset.closeDialog) {
    document.getElementById(target.dataset.closeDialog).close();
    return;
  }
  const action = target.dataset.action;
  if (action === "logout") {
    state.session = null;
    saveState();
    ui.page = "login";
    render();
  } else if (action === "page") {
    ui.page = target.dataset.page;
    render();
  } else if (action === "category") {
    ui.category = target.dataset.category;
    ui.libraryPage = 1;
    ui.page = "library";
    render();
  } else if (action === "admin-tab") {
    ui.adminTab = target.dataset.tab;
    render();
  } else if (action === "apply-library-filter") {
    ui.libraryQuery = document.getElementById("library-search").value.trim();
    ui.category = document.getElementById("library-category").value;
    ui.availability = document.getElementById("library-availability").value;
    ui.libraryPage = 1;
    render();
  } else if (action === "library-page") {
    ui.libraryPage = Number(target.dataset.page);
    render();
  } else if (action === "detail") {
    showBookDetail(Number(target.dataset.id));
  } else if (action === "borrow") {
    borrowBook(Number(target.dataset.id));
  } else if (action === "review") {
    submitReview(Number(target.dataset.id));
  } else if (action === "cancel") {
    cancelLoan(Number(target.dataset.id));
  } else if (action === "approve") {
    approveLoan(Number(target.dataset.id));
  } else if (action === "return") {
    returnLoan(Number(target.dataset.id));
  } else if (action === "quick-transaction") {
    quickTransaction();
  } else if (action === "admin-search") {
    ui.adminQuery = document.getElementById("admin-search").value.trim();
    ui.adminPage = 1;
    render();
  } else if (action === "admin-page") {
    ui.adminPage = Number(target.dataset.page);
    render();
  } else if (action === "add-book") {
    openBookForm();
  } else if (action === "edit-book") {
    openBookForm(Number(target.dataset.id));
  } else if (action === "delete-book") {
    deleteBook(Number(target.dataset.id));
  } else if (action === "post-news") {
    postNews();
  } else if (action === "change-password") {
    changePassword();
  } else if (action === "reset-data") {
    resetData();
  }
});

document.getElementById("otp-confirm").addEventListener("click", confirmOtp);
document.getElementById("book-form").addEventListener("submit", saveBook);

document.addEventListener("keydown", event => {
  if (event.key === "Enter" && otpDialog.open && event.target.id === "otp-input") confirmOtp();
});

ensureAdminPassword().then(() => {
  saveState();
  render();
});
