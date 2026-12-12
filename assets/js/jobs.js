let vacanciesData = [];
let vacanciesLang = "en";
let vacanciesStatus = "active";

function getVacancyText(vacancy, key, lang) {
  if (lang === "ne" && (vacancy[`${key}_ne`] || vacancy[`${key}_np`])) {
    return vacancy[`${key}_ne`] || vacancy[`${key}_np`];
  }
  return vacancy[key] || "";
}

function formatVacancyDate(value, lang) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(lang === "ne" ? "ne-NP" : "en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit"
  });
}

function createDocumentLink(vacancy, lang, url, label, description, fallbackText = "—") {
  const cell = document.createElement("td");

  if (!url) {
    cell.textContent = fallbackText;
    return cell;
  }

  try {
    const safeUrl = new URL(url, window.location.href);
    const allowedProtocols = ["http:", "https:"];
    if (window.location.protocol === "file:") allowedProtocols.push("file:");
    if (!allowedProtocols.includes(safeUrl.protocol)) throw new Error("Unsupported document URL");

    const link = document.createElement("a");
    link.className = "vacancy-notice-link";
    link.href = safeUrl.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    link.title = description || label;
    link.setAttribute("aria-label", `${label}${vacancy.vacancy_no ? ` ${vacancy.vacancy_no}` : ""}`);
    cell.appendChild(link);
  } catch (error) {
    cell.textContent = fallbackText;
  }

  return cell;
}

function createScheduleCell(vacancy, lang) {
  const cell = document.createElement("td");
  const links = [
    { url: vacancy.schedule_url, label: lang === "ne" ? "कार्यतालिका" : "Schedule" },
    { url: vacancy.syllabus_url, label: lang === "ne" ? "पाठ्यक्रम" : "Syllabus" },
    { url: vacancy.schedule_syllabus_url, label: lang === "ne" ? "कार्यतालिका / पाठ्यक्रम" : "Schedule / Syllabus" }
  ].filter((item) => item.url);

  if (links.length === 0) {
    cell.textContent = "—";
    return cell;
  }

  links.forEach((item, index) => {
    if (index > 0) cell.appendChild(document.createTextNode(" / "));
    const linkCell = createDocumentLink(vacancy, lang, item.url, item.label, item.label);
    cell.appendChild(linkCell.firstChild);
  });
  return cell;
}

function isPastVacancy(vacancy) {
  const status = String(vacancy.status || "").trim().toLowerCase();
  if (["active", "open"].includes(status)) return false;
  if (["past", "closed", "expired"].includes(status)) return true;

  const endDate = String(vacancy.open_till || "");
  const match = endDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;

  const end = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return !Number.isNaN(end.getTime()) && end < today;
}

function renderVacancies(lang = "en", message = "") {
  const tableBody = document.getElementById("vacancies-table-body");
  if (!tableBody) return;

  tableBody.replaceChildren();
  document.querySelectorAll(".vacancy-filter").forEach((button) => {
    const isSelected = button.dataset.vacancyStatus === vacanciesStatus;
    button.classList.toggle("active", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });

  const vacancies = vacanciesData.filter((vacancy) =>
    vacanciesStatus === "past" ? isPastVacancy(vacancy) : !isPastVacancy(vacancy)
  );
  if (message || vacancies.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.className = "vacancies-message";
    cell.colSpan = 7;
    cell.textContent = message || (lang === "ne"
      ? vacanciesStatus === "past" ? "कुनै पुराना रिक्त पद उपलब्ध छैनन्।" : "हाल कुनै खुला रिक्त पद उपलब्ध छैन।"
      : vacanciesStatus === "past" ? "There are no past vacancies." : "There are no active vacancies at this time.");
    row.appendChild(cell);
    tableBody.appendChild(row);
    return;
  }

  vacancies.forEach((vacancy) => {
    const row = document.createElement("tr");
    const cells = [
      vacancy.vacancy_no || "—",
      getVacancyText(vacancy, "post", lang) || "—",
      formatVacancyDate(getVacancyText(vacancy, "open_from", lang), lang),
      formatVacancyDate(getVacancyText(vacancy, "open_till", lang), lang)
    ];

    cells.forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    });
    row.appendChild(createScheduleCell(vacancy, lang));
    row.appendChild(createDocumentLink(
      vacancy,
      lang,
      vacancy.notice_url,
      lang === "ne" ? "हेर्नुहोस्" : "View",
      lang === "ne" ? "सूचना हेर्नुहोस्" : "View notice PDF",
      getVacancyText(vacancy, "notice", lang) || "—"
    ));
    row.appendChild(createDocumentLink(
      vacancy,
      lang,
      vacancy.result_url || vacancy.result,
      lang === "ne" ? "हेर्नुहोस्" : "View",
      lang === "ne" ? "नतिजा हेर्नुहोस्" : "View results PDF"
    ));
    tableBody.appendChild(row);
  });
}

function setupVacancyLanguageSync() {
  document.body.addEventListener("click", (event) => {
    const filter = event.target.closest(".vacancy-filter[data-vacancy-status]");
    if (filter) {
      vacanciesStatus = filter.dataset.vacancyStatus;
      renderVacancies(vacanciesLang);
      return;
    }

    const button = event.target.closest(".lang-btn[data-lang]");
    if (!button) return;

    vacanciesLang = button.getAttribute("data-lang") || vacanciesLang;
    renderVacancies(vacanciesLang);
  });

  document.addEventListener("headerLoaded", () => {
    const activeButton = document.querySelector(".lang-btn.active");
    if (!activeButton) return;

    vacanciesLang = activeButton.getAttribute("data-lang") || vacanciesLang;
    renderVacancies(vacanciesLang);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const activeButton = document.querySelector(".lang-btn.active");
  if (activeButton) vacanciesLang = activeButton.getAttribute("data-lang") || vacanciesLang;

  setupVacancyLanguageSync();
  renderVacancies(vacanciesLang, vacanciesLang === "ne" ? "रिक्त पदहरू लोड हुँदैछन्..." : "Loading vacancies...");

  fetch("assets/data/jobs.json")
    .then((response) => {
      if (!response.ok) throw new Error("Failed to load vacancy data");
      return response.json();
    })
    .then((data) => {
      vacanciesData = Array.isArray(data) ? data : data.vacancies;
      if (!Array.isArray(vacanciesData)) throw new Error("Vacancy data must be an array");
      renderVacancies(vacanciesLang);
    })
    .catch((error) => {
      console.error("Error loading vacancies:", error);
      renderVacancies(vacanciesLang, vacanciesLang === "ne"
        ? "रिक्त पदको विवरण लोड गर्न सकिएन। कृपया पछि पुनः प्रयास गर्नुहोस्।"
        : "Vacancy details could not be loaded. Please try again later.");
    });
});
