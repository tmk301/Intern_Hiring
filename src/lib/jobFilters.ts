import type { PublicJobPost } from "@/lib/api";
import {
  USD_TO_VND_RATE,
  type JobFilterOption,
  type JobFilterOptions,
  type JobFilterValue,
} from "@/components/jobs/jobFilterConfig";

export const normalizeText = (value?: string | number | null) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0111/g, "d")
    .replace(/\u0110/g, "d")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase();

const extractNumbers = (text: string) => text.match(/\d+/g) ?? [];

const getSearchText = (job: PublicJobPost) =>
  [
    job.title,
    job.company,
    job.employerName,
    job.employerEmail,
    job.location,
    job.type,
    job.salary,
    job.description,
  ].join(" ");

const parseNumberToken = (token: string) => {
  if (/^\d{1,3}([.,]\d{3})+$/.test(token)) {
    return Number(token.replace(/[.,]/g, ""));
  }
  return Number(token.replace(",", "."));
};

const getSalaryNumbers = (value?: string | null) => {
  const normalizedValue = normalizeText(value);
  const hasMillionUnit = /\b(trieu|million|m)\b/.test(normalizedValue);
  const hasThousandUnit = /\b(k|nghin|thousand)\b/.test(normalizedValue);
  return (
    value
      ?.match(/\d+(?:[.,]\d+)*/g)
      ?.map((item) => {
        const parsedValue = parseNumberToken(item);
        if (!Number.isFinite(parsedValue)) return null;
        if (hasMillionUnit && parsedValue < 1_000) return parsedValue * 1_000_000;
        if (hasThousandUnit && parsedValue < 100_000) return parsedValue * 1_000;
        return parsedValue;
      })
      .filter((item): item is number => item !== null) ?? []
  );
};

const matchesText = (source: string | null, selectedValue: string) => {
  if (!selectedValue) return true;
  const normalizedSource = normalizeText(source);
  const normalizedSelected = normalizeText(selectedValue);
  return Boolean(normalizedSelected && normalizedSource.includes(normalizedSelected));
};

const matchesFilterWithAliases = (source: string | null, selectedValue: string, options: JobFilterOption[]) => {
  if (!selectedValue) return true;
  if (!source) return false;
  const normalizedSource = normalizeText(source);
  const normalizedSelected = normalizeText(selectedValue);
  if (normalizedSource.includes(normalizedSelected)) return true;
  const option = options.find((item) => item.value === selectedValue);
  if (option?.aliases) {
    return option.aliases.some((alias) => normalizedSource.includes(normalizeText(alias)));
  }
  return false;
};

const matchesWorkMode = (job: PublicJobPost, selectedValue: string, options: JobFilterOption[]) => {
  if (!selectedValue) return true;
  if (matchesFilterWithAliases(job.mode, selectedValue, options)) return true;
  return matchesFilterWithAliases(job.description, selectedValue, options);
};

const isJobInUsd = (job: PublicJobPost) => {
  if (job.currency?.trim().toUpperCase() === "USD") return true;
  if (job.salary) {
    const norm = normalizeText(job.salary);
    return norm.includes("usd") || norm.includes("dollar") || job.salary.includes("$");
  }
  return false;
};

const getJobSalaryInVnd = (job: PublicJobPost) => {
  const salaryNumbers = getSalaryNumbers(job.salary);
  if (salaryNumbers.length === 0) return [];
  if (isJobInUsd(job)) {
    return salaryNumbers.map((val) => (val < 100_000 ? val * USD_TO_VND_RATE : val));
  }
  return salaryNumbers;
};

const matchesSalaryRange = (job: PublicJobPost, minSalary: number, maxSalary: number, isActive: boolean) => {
  if (!isActive) return true;
  const salaryNumbers = getJobSalaryInVnd(job);
  if (salaryNumbers.length === 0) return false;
  const jobMinSalary = Math.min(...salaryNumbers);
  const jobMaxSalary = Math.max(...salaryNumbers);
  return jobMaxSalary >= minSalary && jobMinSalary <= maxSalary;
};

const matchesCurrency = (job: PublicJobPost, selectedValue: string) => {
  if (!selectedValue) return true;
  if (job.currency?.trim().toUpperCase() === selectedValue.toUpperCase()) {
    return true;
  }
  if (job.salary) {
    const normalizedSalary = normalizeText(job.salary);
    if (selectedValue.toUpperCase() === "USD") {
      return normalizedSalary.includes("usd") || normalizedSalary.includes("dollar") || job.salary.includes("$");
    }
    if (selectedValue.toUpperCase() === "VND") {
      return normalizedSalary.includes("vnd") || normalizedSalary.includes("dong") || normalizedSalary.includes("d");
    }
  }
  return false;
};

const hasAnyPhrase = (source: string, phrases: string[]) =>
  phrases.some((phrase) => source.includes(normalizeText(phrase)));

const matchesExperience = (job: PublicJobPost, selectedValue: string) => {
  if (!selectedValue) return true;
  if (job.experience && normalizeText(job.experience) === normalizeText(selectedValue)) {
    return true;
  }
  const normalizedSource = normalizeText(job.description);
  if (!normalizedSource) return false;
  switch (selectedValue) {
    case "no-experience":
      return hasAnyPhrase(normalizedSource, [
        "Chưa có kinh nghiệm",
        "Không yêu cầu kinh nghiệm",
        "Không cần kinh nghiệm",
        "No experience",
        "Fresher",
        "Entry level",
      ]);
    case "under-1-year":
      return hasAnyPhrase(normalizedSource, [
        "Dưới 1 năm",
        "Ít hơn 1 năm",
        "Less than 1 year",
        "Under 1 year",
      ]);
    case "1-year":
      return (
        !hasAnyPhrase(normalizedSource, ["Dưới 1 năm", "Ít hơn 1 năm", "Less than 1 year", "Under 1 year"]) &&
        hasAnyPhrase(normalizedSource, ["1 năm kinh nghiệm", "Kinh nghiệm 1 năm", "1 year experience", "Experience 1 year"])
      );
    case "2-years":
      return hasAnyPhrase(normalizedSource, ["2 năm kinh nghiệm", "Kinh nghiệm 2 năm", "2 years experience", "Experience 2 years"]);
    case "3-years":
      return (
        !hasAnyPhrase(normalizedSource, ["Trên 3 năm", "Hơn 3 năm", "More than 3 years", "Over 3 years"]) &&
        hasAnyPhrase(normalizedSource, ["3 năm kinh nghiệm", "Kinh nghiệm 3 năm", "3 years experience", "Experience 3 years"])
      );
    case "over-3-years":
      return hasAnyPhrase(normalizedSource, [
        "Trên 3 năm",
        "Hơn 3 năm",
        "More than 3 years",
        "Over 3 years",
      ]);
    default:
      return false;
  }
};

const getCandidateTexts = (selectedValue: string, options: JobFilterOption[], translate: (key: string) => string) => {
  const option = options.find((item) => item.value === selectedValue || item.label === selectedValue);
  return option
    ? ([option.label, option.value, option.labelKey ? translate(option.labelKey) : undefined, ...(option.aliases ?? [])].filter(
        Boolean,
      ) as string[])
    : [selectedValue];
};

export const matchesCity = (
  source: string | null,
  selectedValue: string,
  options: JobFilterOption[],
  translate: (key: string) => string,
) => {
  if (!selectedValue) return true;
  if (!source) return false;
  const normalizedSource = normalizeText(source);
  const candidates = getCandidateTexts(selectedValue, options, translate);
  return candidates.some((candidate) => normalizedSource.includes(normalizeText(candidate)));
};

export const matchesDistrict = (
  source: string | null,
  selectedValue: string,
  options: JobFilterOption[],
  translate: (key: string) => string,
) => {
  if (!selectedValue) return true;
  if (!source) return false;
  const normalizedSource = normalizeText(source);
  const candidates = getCandidateTexts(selectedValue, options, translate);
  return candidates.some((candidate) => {
    const normalizedCandidate = normalizeText(candidate);
    const numbers = extractNumbers(normalizedCandidate);
    if (numbers.length === 1) {
      const targetNum = numbers[0];
      const districtRegex = new RegExp(`(?<!\\b(phuong|p|xa)\\s*\\.?\\s*)\\b(quan|q|huyen|h|tx|dist|district)\\s*\\.?\\s*${targetNum}\\b`, "i");
      return districtRegex.test(normalizedSource);
    }
    return normalizedSource.includes(normalizedCandidate);
  });
};

export const matchesWard = (
  source: string | null,
  selectedValue: string,
  options: JobFilterOption[],
  translate: (key: string) => string,
) => {
  if (!selectedValue) return true;
  if (!source) return false;
  const normalizedSource = normalizeText(source);
  const candidates = getCandidateTexts(selectedValue, options, translate);
  return candidates.some((candidate) => {
    const normalizedCandidate = normalizeText(candidate);
    const numbers = extractNumbers(normalizedCandidate);
    if (numbers.length === 1) {
      const targetNum = numbers[0];
      const wardRegex = new RegExp(`(?<!\\b(quan|q|huyen|h|tx|dist|district)\\s*\\.?\\s*)\\b(phuong|p|xa|ward)\\s*\\.?\\s*${targetNum}\\b`, "i");
      return wardRegex.test(normalizedSource);
    }
    return normalizedSource.includes(normalizedCandidate);
  });
};

const matchesLocationText = (source: string | null, selectedLocation: string) => {
  if (!selectedLocation) return true;
  if (!source) return false;
  const normalizedSource = normalizeText(source);
  const normalizedSelected = normalizeText(selectedLocation);
  const numbers = extractNumbers(normalizedSelected);
  if (numbers.length === 1) {
    const targetNum = numbers[0];
    if (normalizedSelected.includes("quan") || normalizedSelected.includes("q ") || /^q\d+$/.test(normalizedSelected) || normalizedSelected.includes("district")) {
      const strictDistrictRegex = new RegExp(`(?<!\\b(phuong|p|xa)\\s*\\.?\\s*)\\b(quan|q|huyen|h|dist|district)\\s*\\.?\\s*${targetNum}\\b`, "i");
      return strictDistrictRegex.test(normalizedSource);
    }
    if (normalizedSelected.includes("phuong") || normalizedSelected.includes("p ") || /^p\d+$/.test(normalizedSelected) || normalizedSelected.includes("ward")) {
      const strictWardRegex = new RegExp(`(?<!\\b(quan|q|huyen|h|dist|district)\\s*\\.?\\s*)\\b(phuong|p|xa|ward)\\s*\\.?\\s*${targetNum}\\b`, "i");
      return strictWardRegex.test(normalizedSource);
    }
  }
  return normalizedSource.includes(normalizedSelected);
};

export const filterJobs = (
  jobs: PublicJobPost[],
  value: JobFilterValue,
  options: JobFilterOptions,
  translate: (key: string) => string,
) =>
  jobs.filter((job) => {
    const searchText = normalizeText(getSearchText(job));
    const rawMinSalary = Number(value.salaryMin || 0);
    const rawMaxSalary = Number(value.salaryMax || 50_000_000);
    const minSalary = Math.min(rawMinSalary, rawMaxSalary);
    const maxSalary = Math.max(rawMinSalary, rawMaxSalary);
    const salaryFilterActive =
      Boolean(value.salaryMin || value.salaryMax) && !(minSalary === 0 && maxSalary === 50_000_000);
    return (
      (!value.keyword || searchText.includes(normalizeText(value.keyword))) &&
      matchesCity(job.location, value.city, options.cities, translate) &&
      matchesDistrict(job.location, value.district, options.districts, translate) &&
      matchesWard(job.location, value.ward, options.wards, translate) &&
      matchesLocationText(job.location, value.location) &&
      matchesWorkMode(job, value.workMode, options.workModes) &&
      matchesFilterWithAliases(job.type, value.jobType, options.jobTypes) &&
      matchesText(job.company, value.company) &&
      matchesCurrency(job, value.currency) &&
      matchesExperience(job, value.experience) &&
      matchesSalaryRange(job, minSalary, maxSalary, salaryFilterActive)
    );
  });
