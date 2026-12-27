import { uraiDaftarNama as u } from "../../src/worker/tempel-nama.js";

it("CRLF, baris kosong, spasi, duplikat", () => expect(u("Budi\r\n\r\n  Siti   Aminah \nbudi")).toEqual(["Budi", "Siti Aminah"]));
it("tabel No/Nama dari Excel", () => expect(u("No\tNama\n1\tBudi\n2\tSiti")).toEqual(["Budi", "Siti"]));
it("tabel dengan kolom kosong di ujung", () => expect(u("1\tBudi\t\n2\tSiti\t")).toEqual(["Budi", "Siti"]));
it("penomoran 1. dan 2)", () => expect(u("1. Budi\n2) Siti")).toEqual(["Budi", "Siti"]));
it("judul kolom 'Nama Siswa' dilewati", () => expect(u("Nama Siswa\nBudi")).toEqual(["Budi"]));
it("karakter khusus dipertahankan", () => expect(u("<b>O'Neil</b> & co")).toEqual(["<b>O'Neil</b> & co"]));
it("nama > 60 karakter dilewati", () => expect(u("x".repeat(61))).toEqual([]));
it("teks kosong atau bukan teks", () => { expect(u("")).toEqual([]); expect(u(undefined)).toEqual([]); });
it("absensi Excel dengan kolom NIS dan L/P", () =>
  expect(u("No\tNIS\tNama Siswa\tL/P\n1\t0012345\tBudi Santoso\tL\n2\t0012346\tSiti\tP")).toEqual(["Budi Santoso", "Siti"]));
it("judul NAMA di tengah tabel menentukan kolom", () =>
  expect(u("NO\tNAMA\tJK\tKELAS\n1\tBudi\tL\tX TKJ 1\n2\tAni\tP\tX TKJ 1")).toEqual(["Budi", "Ani"]));
it("tanpa judul: ambil sel yang paling banyak hurufnya", () => expect(u("1\tBudi\tL\n2\tAni\tP")).toEqual(["Budi", "Ani"]));
it("judul 'Nama Peserta Didik' dilewati", () => expect(u("Nama Peserta Didik\nBudi")).toEqual(["Budi"]));
it("penomoran tanpa spasi: 1.Budi dan 2)Siti", () => expect(u("1.Budi\n2)Siti")).toEqual(["Budi", "Siti"]));
it("nama pendek satu kolom tetap masuk", () => expect(u("Ani\nEdo")).toEqual(["Ani", "Edo"]));
