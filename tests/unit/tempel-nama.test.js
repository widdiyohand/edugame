import { uraiDaftarNama as u } from "../../src/worker/tempel-nama.js";

it("CRLF, baris kosong, spasi, duplikat", () => expect(u("Budi\r\n\r\n  Siti   Aminah \nbudi")).toEqual(["Budi", "Siti Aminah"]));
it("tabel No/Nama dari Excel", () => expect(u("No\tNama\n1\tBudi\n2\tSiti")).toEqual(["Budi", "Siti"]));
it("tabel dengan kolom kosong di ujung", () => expect(u("1\tBudi\t\n2\tSiti\t")).toEqual(["Budi", "Siti"]));
it("penomoran 1. dan 2)", () => expect(u("1. Budi\n2) Siti")).toEqual(["Budi", "Siti"]));
it("judul kolom 'Nama Siswa' dilewati", () => expect(u("Nama Siswa\nBudi")).toEqual(["Budi"]));
it("karakter khusus dipertahankan", () => expect(u("<b>O'Neil</b> & co")).toEqual(["<b>O'Neil</b> & co"]));
it("nama > 60 karakter dilewati", () => expect(u("x".repeat(61))).toEqual([]));
it("teks kosong atau bukan teks", () => { expect(u("")).toEqual([]); expect(u(undefined)).toEqual([]); });
