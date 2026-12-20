
export type ClassSchedule = {
  id: number;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
};

export type ArtClass = {
  id: number;
  name: string;
  category: string;
  gradeGroup: string;
  description: string;
  teacher: string;
  maxStudents: number;
  enrolledStudents: number;
  schedules: ClassSchedule[];
};

export type ClassInput = {
  name: string;
  category: string;
  gradeGroup: string;
  description: string;
  teacher: string;
  maxStudents: number;
  schedules: {
    dayOfWeek: string;
    startTime: string;
    endTime: string;
  }[];
};

const API = "/api/classes";

async function request<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const errorMessage = await response.text();

    throw new Error(
      errorMessage ||
        `Class request failed (${response.status})`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// GET - Load all classes
export const getClasses = (signal?: AbortSignal) =>
  request<ArtClass[]>(API, { signal });

// POST - Create a new class
export const addClass = (data: ClassInput) =>
  request<ArtClass>(API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

// PUT - Update an existing class
export const updateClass = (
  id: number,
  data: ClassInput
) =>
  request<ArtClass>(`${API}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

// DELETE - Remove a class
export const deleteClass = (id: number) =>
  request<void>(`${API}/${id}`, {
    method: "DELETE",
  });

export function usesGrades(category: string) {
  return category === "kids" || category === "teens";
}

export function classGroupLabel(item: ArtClass) {
  return formatSchoolGrade(item.gradeGroup ?? "") || "Grade not specified";
}

export function formatSchoolGrade(value: string) {
  const input = value.trim();
  if (/^\d+$/.test(input)) return "Grade " + input;
  if (/^\d+\s*[-\u2013]\s*\d+$/.test(input)) return "Grades " + input;
  return input;
}