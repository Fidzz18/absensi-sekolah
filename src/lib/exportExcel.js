// src/lib/exportExcel.js
// -----------------------------------------------------------------------
// Export data rekap ke file Excel (.xlsx), pakai library SheetJS (npm).
// -----------------------------------------------------------------------
import * as XLSX from "xlsx";

/**
 * Export rekap kelas per mapel ke Excel.
 * rows: [{ name, hadir, total, persen }, ...]
 */
export function exportRekapKelas(rows, judul = "Rekap Absensi") {
  const sheetData = rows.map((r, i) => ({
    No: i + 1,
    Nama: r.name,
    Hadir: r.hadir,
    Total: r.total,
    Persentase: `${r.persen}%`,
  }));

  const worksheet = XLSX.utils.json_to_sheet(sheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Rekap");

  const fileName = `${judul.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

/**
 * Export matrix siswa x tanggal (H/A) untuk 1 kelas + 1 mapel.
 * pivotRows: [{ name, "2026-07-01": "H", "2026-07-02": "A", ... }]
 */
export function exportMatrixHarian(pivotRows, judul = "Rekap_Harian") {
  const worksheet = XLSX.utils.json_to_sheet(pivotRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Rekap Harian");

  const fileName = `${judul.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}
