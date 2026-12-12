
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
export interface Artwork {
  id: number;
  studentName: string;
  title: string | null;
  imageUrl: string;
  pdfPage: number | null;
}

export interface Exhibition {
  id: number;
  year: number;
  title: string;
  pdfUrl: string;
  pageCount: number | null;
  artworks: Artwork[];
}

export default function useStudentsLogic() {
  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
const [page, setPage] = useState(1);
const [pageRequestId, setPageRequestId] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadExhibitions() {
      try {
        const response = await fetch("/api/exhibitions", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Failed to load exhibitions");
        }

        const data: Exhibition[] = await response.json();

        const sorted = [...data].sort(
          (a, b) => b.year - a.year
        );

        setExhibitions(sorted);
        setSelectedYear(sorted[0]?.year ?? null);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError("Could not load exhibitions.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadExhibitions();

    return () => controller.abort();
  }, []);

  const exhibition =
    exhibitions.find((item) => item.year === selectedYear) ?? null;

  const filteredArtworks =
    exhibition?.artworks?.filter((artwork) =>
      artwork.studentName
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    ) ?? [];

  function changeYear(year: number) {
    setSelectedYear(year);
    setPage(1);
    setSearch("");
  }

 function goToPage(nextPage: number) {
  const maxPage = exhibition?.pageCount;

  setPage(
    Math.max(
      1,
      maxPage ? Math.min(maxPage, nextPage) : nextPage
    )
  );

  // Trigger navigation even when the same artwork is clicked again.
  setPageRequestId((previous) => previous + 1);

  document
    .getElementById("student-book")
    ?.scrollIntoView({ behavior: "smooth" });
}

const [uploadYear, setUploadYear] = useState(
  new Date().getFullYear()
);
const [uploadTitle, setUploadTitle] = useState("");
const [uploadFile, setUploadFile] = useState<File | null>(null);
const [uploading, setUploading] = useState(false);
const [uploadMessage, setUploadMessage] = useState("");

async function handleUpload(
  event: FormEvent<HTMLFormElement>
) {
  event.preventDefault();

  if (!uploadFile) {
    setUploadMessage("Please select a PDF.");
    return;
  }

  if (
    uploadFile.type !== "application/pdf" &&
    !uploadFile.name.toLowerCase().endsWith(".pdf")
  ) {
    setUploadMessage("Only PDF files are allowed.");
    return;
  }

  const formData = new FormData();

  formData.append("year", String(uploadYear));
  formData.append("title", uploadTitle.trim());
  formData.append("file", uploadFile);

  try {
    setUploading(true);
    setUploadMessage("");

    const response = await fetch("/api/exhibitions", {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error("Only hosts can upload exhibitions.");
      }

      if (response.status === 409) {
        throw new Error(
          "An exhibition already exists for this year."
        );
      }

      throw new Error("Failed to upload exhibition PDF.");
    }

    setUploadMessage("Exhibition PDF uploaded successfully!");
    setUploadFile(null);
    setUploadTitle("");

    // Refresh the page data until we add a shared refresh function.
    window.location.reload();
  } catch (err) {
    setUploadMessage(
      err instanceof Error
        ? err.message
        : "Upload failed."
    );
  } finally {
    setUploading(false);
  }
}

 
  // HOST: STUDENT ARTWORK UPLOAD

  const [artworkStudentName, setArtworkStudentName] = useState("");
  const [artworkYear, setArtworkYear] = useState("");
  const [artworkPage, setArtworkPage] = useState("");
  const [artworkTitle, setArtworkTitle] = useState("");
  const [artworkFile, setArtworkFile] = useState<File | null>(null);

  const [artworkUploading, setArtworkUploading] = useState(false);
  const [artworkMessage, setArtworkMessage] = useState("");

  async function handleArtworkUpload(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setArtworkMessage("");

    const year = Number(artworkYear);
    const pdfPage = Number(artworkPage);

    const selectedExhibition = exhibitions.find(
      (item) => item.year === year
    );

    if (!selectedExhibition) {
      setArtworkMessage("Please select an existing exhibition.");
      return;
    }

    if (!artworkStudentName.trim()) {
      setArtworkMessage("Please enter the student's name.");
      return;
    }

    if (
      !Number.isInteger(pdfPage) ||
      pdfPage < 1 ||
      (selectedExhibition.pageCount !== null &&
        pdfPage > selectedExhibition.pageCount)
    ) {
      setArtworkMessage("Please enter a valid PDF page number.");
      return;
    }

    if (!artworkFile) {
      setArtworkMessage("Please select an artwork image.");
      return;
    }

    const extension = artworkFile.name
      .split(".")
      .pop()
      ?.toLowerCase();

    if (
      !["jpg", "jpeg", "png", "webp"].includes(extension ?? "") ||
      artworkFile.size > 10 * 1024 * 1024
    ) {
      setArtworkMessage(
        "Choose a JPG, PNG, or WebP image under 10 MB."
      );
      return;
    }

    const formData = new FormData();

    formData.append("studentName", artworkStudentName.trim());
    formData.append("year", String(year));
    formData.append("pdfPage", String(pdfPage));
    formData.append("title", artworkTitle.trim());
    formData.append("file", artworkFile);

    try {
      setArtworkUploading(true);

      const response = await fetch("/api/student-artworks", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (!response.ok) {
        const result: { error?: string } = await response
          .json()
          .catch(() => ({}));

        throw new Error(
          result.error || "Failed to upload student artwork."
        );
      }

      setArtworkMessage("Student artwork uploaded successfully!");

      setArtworkStudentName("");
      setArtworkPage("");
      setArtworkTitle("");
      setArtworkFile(null);

      // Refresh exhibition data so the gallery includes the new artwork.
      const refreshResponse = await fetch("/api/exhibitions", {
        credentials: "include",
      });

      if (refreshResponse.ok) {
        const data: Exhibition[] = await refreshResponse.json();

        setExhibitions(
          [...data].sort((a, b) => b.year - a.year)
        );
      }

    } catch (err) {
      setArtworkMessage(
        err instanceof Error ? err.message : "Upload failed."
      );
    } finally {
      setArtworkUploading(false);
    }
  }

  // HOST: MANAGE STUDENT ARTWORKS

  const [editingArtworkId, setEditingArtworkId] = useState<number | null>(null);
  const [editStudentName, setEditStudentName] = useState("");
  const [editYear, setEditYear] = useState("");
  const [editPage, setEditPage] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [managementBusy, setManagementBusy] = useState(false);
  const [managementMessage, setManagementMessage] = useState("");

  // Combine artworks from all exhibition years into one table.
  const managedArtworks = exhibitions.flatMap((item) =>
    (item.artworks ?? []).map((artwork) => ({
      ...artwork,
      exhibitionYear: item.year,
    }))
  );

  function startEditingArtwork(
    artwork: Artwork & { exhibitionYear: number }
  ) {
    setEditingArtworkId(artwork.id);
    setEditStudentName(artwork.studentName);
    setEditYear(String(artwork.exhibitionYear));
    setEditPage(String(artwork.pdfPage ?? ""));
    setEditTitle(artwork.title ?? "");
    setManagementMessage("");
  }

  function cancelEditingArtwork() {
    setEditingArtworkId(null);
    setManagementMessage("");
  }

  async function refreshStudentArtworks() {
    const response = await fetch("/api/exhibitions", {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Could not refresh student artworks.");
    }

    const data: Exhibition[] = await response.json();

    setExhibitions(
      [...data].sort((a, b) => b.year - a.year)
    );
  }

  async function handleEditArtwork(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (editingArtworkId === null) return;

    const year = Number(editYear);
    const pdfPage = Number(editPage);

    const selectedExhibition = exhibitions.find(
      (item) => item.year === year
    );

    if (!editStudentName.trim()) {
      setManagementMessage("Please enter a student name.");
      return;
    }

    if (!selectedExhibition) {
      setManagementMessage("Please select an exhibition.");
      return;
    }

    if (
      !Number.isInteger(pdfPage) ||
      pdfPage < 1 ||
      (selectedExhibition.pageCount !== null &&
        pdfPage > selectedExhibition.pageCount)
    ) {
      setManagementMessage("Please enter a valid PDF page.");
      return;
    }

    setManagementBusy(true);
    setManagementMessage("");

    try {
      const response = await fetch(
        `/api/student-artworks/${editingArtworkId}`,
        {
          method: "PUT",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            studentName: editStudentName.trim(),
            year,
            pdfPage,
            title: editTitle.trim(),
          }),
        }
      );

      if (!response.ok) {
        const result: { error?: string } = await response
          .json()
          .catch(() => ({}));

        throw new Error(
          result.error ?? "Could not update student artwork."
        );
      }

      await refreshStudentArtworks();

      setEditingArtworkId(null);
      setManagementMessage("Student artwork updated successfully!");
    } catch (err) {
      setManagementMessage(
        err instanceof Error ? err.message : "Update failed."
      );
    } finally {
      setManagementBusy(false);
    }
  }

  async function handleDeleteArtwork(id: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this student artwork?"
    );

    if (!confirmed) return;

    setManagementBusy(true);
    setManagementMessage("");

    try {
      const response = await fetch(
        `/api/student-artworks/${id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (!response.ok) {
        const result: { error?: string } = await response
          .json()
          .catch(() => ({}));

        throw new Error(
          result.error ?? "Could not delete student artwork."
        );
      }

      await refreshStudentArtworks();

      if (editingArtworkId === id) {
        setEditingArtworkId(null);
      }

      setManagementMessage("Student artwork deleted successfully!");
    } catch (err) {
      setManagementMessage(
        err instanceof Error ? err.message : "Delete failed."
      );
    } finally {
      setManagementBusy(false);
    }
  }

return {
  // Exhibitions
  exhibitions,
  exhibition,
  selectedYear,
  changeYear,

  // PDF viewer
  page,
  goToPage,

  // Student gallery
  search,
  setSearch,
  filteredArtworks,

  // Loading and errors
  loading,
  error,

  // Host PDF upload
  uploadYear,
  setUploadYear,
  uploadTitle,
  setUploadTitle,
  uploadFile,
  setUploadFile,
  uploading,
  uploadMessage,
  handleUpload,

   // Host student management
  managedArtworks,
  editingArtworkId,
  editStudentName,
  setEditStudentName,
  editYear,
  setEditYear,
  editPage,
  setEditPage,
  editTitle,
  setEditTitle,
  managementBusy,
  managementMessage,
  startEditingArtwork,
  cancelEditingArtwork,
  handleEditArtwork,
  handleDeleteArtwork,

    // Host student artwork upload
  artworkStudentName,
  setArtworkStudentName,
  artworkYear,
  setArtworkYear,
  artworkPage,
  setArtworkPage,
  artworkTitle,
  setArtworkTitle,
  artworkFile,
  setArtworkFile,
  artworkUploading,
  artworkMessage,
  handleArtworkUpload,
  // Flipbook navigation — keep this!
  pageRequestId,
};

}
