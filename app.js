const categories = {
  news: ["Новости", "badge-news"],
  prescription: ["Предписание", "badge-prescription"],
  contribution: ["Взносы", "badge-contribution"],
};

const byId = (id) => document.getElementById(id);

function formatDate(value) {
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(parsed);
}

function emptyMessage(message) {
  const empty = document.createElement("p");
  empty.className = "empty-state";
  empty.textContent = message;
  return empty;
}

function renderPost(post) {
  const article = document.createElement("article");
  article.className = `post-card${post.category === "prescription" ? " post-card-important" : ""}`;
  const meta = document.createElement("div");
  meta.className = "post-meta";
  const [label, badgeClass] = categories[post.category];
  const badge = document.createElement("span");
  badge.className = `badge ${badgeClass}`;
  badge.textContent = label;
  const time = document.createElement("time");
  time.dateTime = post.publishDate;
  time.textContent = formatDate(post.publishDate);
  meta.append(badge, time);

  const title = document.createElement("h3");
  title.textContent = post.title;
  const body = document.createElement("p");
  body.className = "post-body";
  body.textContent = post.body;
  article.append(meta, title, body);
  return article;
}

function renderDocument(documentInfo) {
  const row = document.createElement("article");
  row.className = "document-row";
  const icon = document.createElement("span");
  icon.className = "file-icon";
  icon.textContent = documentInfo.extension.toUpperCase();
  const info = document.createElement("div");
  info.className = "document-info";
  const title = document.createElement("h3");
  title.textContent = documentInfo.title;
  const summary = document.createElement("p");
  summary.textContent = documentInfo.summary || "Официальный документ";
  const meta = document.createElement("span");
  meta.className = "document-meta";
  meta.textContent = `${formatDate(documentInfo.publishDate)} · ${(documentInfo.size / 1024).toFixed(0)} КБ`;
  info.append(title, summary, meta);

  const link = document.createElement("a");
  link.className = "button button-light document-download";
  link.href = documentInfo.file.split("/").map(encodeURIComponent).join("/");
  link.textContent = "Скачать";
  link.setAttribute("aria-label", `Скачать документ: ${documentInfo.title}`);
  row.append(icon, info, link);
  return row;
}

function renderPosts(posts) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const visible = posts.filter((post) => {
    if (!categories[post.category]) return false;
    const publishDate = new Date(`${post.publishDate}T00:00:00`);
    return !Number.isNaN(publishDate.getTime()) && publishDate <= today;
  });

  for (const [category, targetId] of [
    ["news", "news-list"],
    ["prescription", "prescriptions-list"],
    ["contribution", "contributions-list"],
  ]) {
    const target = byId(targetId);
    const matching = visible
      .filter((post) => post.category === category)
      .sort((left, right) => right.publishDate.localeCompare(left.publishDate));
    target.replaceChildren(
      ...(matching.length
        ? matching.map(renderPost)
        : [emptyMessage("Публикаций пока нет.")]),
    );
  }
}

function setupContact(email) {
  const form = byId("contact-form");
  if (!email || !/^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(email)) {
    form.hidden = true;
    document.querySelector(".contact-panel").classList.add("contact-unconfigured");
    byId("contact-status").textContent =
      "Контакт для запроса оригиналов появится здесь после того, как правление добавит официальный email.";
    return;
  }

  document.querySelector(".contact-panel").classList.remove("contact-unconfigured");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = new FormData(form);
    const subject = `Запрос оригинала документа: ${values.get("document")}`;
    const body = [
      `Имя: ${values.get("name")}`,
      `Email для ответа: ${values.get("email")}`,
      `Документ: ${values.get("document")}`,
      `Комментарий: ${values.get("message") || "нет"}`,
    ].join("\n");
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    byId("contact-status").textContent =
      "Откроется почтовая программа для отправки запроса. Проверьте и отправьте письмо.";
  });
}

async function loadSite() {
  try {
    const response = await fetch("./content.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Не удалось загрузить публикации.");
    const content = await response.json();
    const posts = Array.isArray(content.posts) ? content.posts : [];
    const documents = Array.isArray(content.documents) ? content.documents : [];
    renderPosts(posts);

    const publicDocuments = documents
      .filter((item) => item && typeof item.file === "string" && item.file.startsWith("documents/"))
      .filter((item) => item.publishDate && new Date(`${item.publishDate}T00:00:00`) <= new Date())
      .sort((left, right) => right.publishDate.localeCompare(left.publishDate));
    byId("documents-list").replaceChildren(
      ...(publicDocuments.length
        ? publicDocuments.map(renderDocument)
        : [emptyMessage("Опубликованных документов пока нет.")]),
    );
    const contributionDocs = publicDocuments.filter((item) =>
      /взнос|смет|оплат|плат[её]ж|реквизит/i.test(item.title),
    );
    byId("contributions-documents").replaceChildren(...contributionDocs.map(renderDocument));
    setupContact(typeof content.contactEmail === "string" ? content.contactEmail : "");
  } catch {
    for (const target of [
      "news-list",
      "prescriptions-list",
      "contributions-list",
      "documents-list",
    ]) {
      byId(target).replaceChildren(
        emptyMessage("Не удалось загрузить информацию. Попробуйте обновить страницу позже."),
      );
    }
    setupContact("");
  }
}

byId("menu-toggle").addEventListener("click", () => {
  const nav = byId("main-nav");
  const button = byId("menu-toggle");
  const open = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("is-open", open);
});

byId("main-nav").addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    byId("main-nav").classList.remove("is-open");
    byId("menu-toggle").setAttribute("aria-expanded", "false");
  }
});

loadSite();
