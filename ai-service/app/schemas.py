"""Kontrak data ringkasan (format JSON yang dikirim server ke LLM).

Semua angka dihitung server dari database. LLM hanya merangkum.
Format ini juga yang perlu disepakati dengan tim FS untuk OpenAPI.
"""
from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, model_validator

# Toleransi validasi silang. Data agregat dari Laravel bisa berbeda beberapa
# rupiah karena pembulatan; 2% cukup longgar untuk itu tetapi tetap menangkap
# kesalahan nyata (mis. rata-rata dihitung dari periode yang salah).
TOLERANSI_RASIO = 0.02


class ProdukTerlaris(BaseModel):
    nama: str
    jumlah_terjual: int = Field(ge=0)
    omzet: int = Field(ge=0, description="Rupiah")


class PrediksiHarian(BaseModel):
    """Selaras dengan kontrak GET /api/forecast/7-days (prediksi_omzet, estimasi_transaksi, estimasi_total_porsi)."""
    tanggal: str = Field(description="YYYY-MM-DD")
    hari: Optional[str] = Field(default=None, description="Senin..Minggu")
    omzet: int = Field(ge=0, description="Prediksi omzet, Rupiah (= prediksi_omzet)")
    estimasi_transaksi: Optional[int] = Field(default=None, ge=0)
    estimasi_porsi: Optional[int] = Field(default=None, ge=0, description="= estimasi_total_porsi")


class ModelInfo(BaseModel):
    nama_model: str
    mape: Optional[float] = Field(default=None, description="Persen")
    mae: Optional[int] = Field(default=None, description="Rupiah")


class StokEstimasi(BaseModel):
    bahan: str
    kebutuhan: float = Field(ge=0)
    satuan: str


class RingkasanData(BaseModel):
    periode_mulai: str = Field(description="YYYY-MM-DD")
    periode_selesai: str = Field(description="YYYY-MM-DD")
    total_omzet: int = Field(ge=0, description="Rupiah")
    jumlah_transaksi: int = Field(ge=0)
    rata_rata_per_transaksi: int = Field(ge=0, description="Rupiah")
    produk_terlaris: List[ProdukTerlaris] = []
    komposisi_kanal: Dict[str, int] = Field(default_factory=dict, description="mis. Offline/GoFood/WhatsApp -> jumlah transaksi")
    komposisi_pembayaran: Dict[str, int] = Field(default_factory=dict, description="mis. Tunai/QRIS -> jumlah transaksi")
    prediksi_7_hari: List[PrediksiHarian] = []
    model_prediksi: Optional[ModelInfo] = None
    estimasi_stok_7_hari: List[StokEstimasi] = Field(
        default_factory=list,
        description="Per bahan baku bila BOM tersedia; sementara boleh berupa porsi per produk (satuan 'porsi')")

    @model_validator(mode="after")
    def _cek_konsistensi(self):
        """Validasi silang antar-field.

        Tujuannya menangkap bug agregasi di Laravel sebelum LLM merangkum angka
        yang salah. Pesan error menyebut field + nilai supaya mudah dilacak.
        """
        # 1. Periode masuk akal
        try:
            mulai = datetime.fromisoformat(self.periode_mulai).date()
            selesai = datetime.fromisoformat(self.periode_selesai).date()
        except ValueError as e:
            raise ValueError(
                "periode_mulai/periode_selesai harus format YYYY-MM-DD"
            ) from e
        if mulai > selesai:
            raise ValueError(
                f"periode_mulai ({mulai}) tidak boleh setelah periode_selesai ({selesai})"
            )

        # 2. Rata-rata per transaksi harus konsisten dengan total omzet
        if self.jumlah_transaksi > 0:
            harapan = self.total_omzet / self.jumlah_transaksi
            selisih = abs(self.rata_rata_per_transaksi - harapan)
            batas = max(2.0, harapan * TOLERANSI_RASIO)
            if selisih > batas:
                raise ValueError(
                    "rata_rata_per_transaksi tidak konsisten: "
                    f"{self.rata_rata_per_transaksi} vs total_omzet/jumlah_transaksi "
                    f"= {harapan:,.0f} (selisih {selisih:,.0f}, batas {batas:,.0f})"
                )

        # 3. Omzet produk terlaris tidak boleh melebihi total omzet
        omzet_produk = sum(p.omzet for p in self.produk_terlaris)
        batas_produk = self.total_omzet * (1 + TOLERANSI_RASIO) + 2
        if omzet_produk > batas_produk:
            raise ValueError(
                f"total omzet produk_terlaris ({omzet_produk:,}) melebihi "
                f"total_omzet ({self.total_omzet:,})"
            )

        # 4. Komposisi kanal/pembayaran tidak boleh melebihi jumlah transaksi
        for nama, komposisi in (
            ("komposisi_kanal", self.komposisi_kanal),
            ("komposisi_pembayaran", self.komposisi_pembayaran),
        ):
            total = sum(komposisi.values())
            if total > self.jumlah_transaksi:
                raise ValueError(
                    f"jumlah {nama} ({total}) melebihi jumlah_transaksi "
                    f"({self.jumlah_transaksi})"
                )

        return self


class SummaryRequest(BaseModel):
    data: RingkasanData


class AskRequest(BaseModel):
    pertanyaan: str = Field(min_length=1, max_length=500)
    data: RingkasanData


class AIResponse(BaseModel):
    jawaban: str
    sumber: Literal["llm", "template", "ditolak", "cache"]
    catatan: Optional[str] = None


class RagAskRequest(BaseModel):
    pertanyaan: str = Field(min_length=1, max_length=500)


# ── Prediksi omzet harian (model notebook CRISP-DM) ──────────────────────────


class RiwayatHarian(BaseModel):
    tanggal: str = Field(description="YYYY-MM-DD")
    omzet: int = Field(ge=0, description="Omzet aktual hari itu (Rupiah)")


class ForecastItem(BaseModel):
    tanggal: str
    hari: str
    prediksi_omzet: int
    estimasi_transaksi: int
    estimasi_porsi: int


class PeriodeData(BaseModel):
    mulai: str
    selesai: str
    hari: int


class ForecastModelInfo(BaseModel):
    nama_model: str
    mape: Optional[float] = None
    mae: Optional[float] = None
    r2: Optional[float] = None
    trained_at: Optional[str] = None
    periode_data: Optional[PeriodeData] = None


class ForecastRequest(BaseModel):
    hari: int = Field(default=7, ge=1, le=30, description="Horizon prediksi")
    mulai: Optional[str] = Field(
        default=None, description="Tanggal awal YYYY-MM-DD; default H+1 dari riwayat"
    )
    riwayat: Optional[List[RiwayatHarian]] = Field(
        default=None,
        description=(
            "Minimal 7 hari terakhir (berurutan) agar lag H-1/H-3/H-7 akurat. "
            "Bila kosong, dipakai riwayat yang tersimpan di artefak model."
        ),
    )


class ForecastResponse(BaseModel):
    model: ForecastModelInfo
    mulai: str
    forecast: List[ForecastItem]
    total_omzet: int
    catatan: Optional[str] = None


class ChatRequest(BaseModel):
    pertanyaan: str = Field(min_length=1, max_length=500)
    peran: Literal["admin", "kasir"] = Field(
        default="admin",
        description=(
            "Peran pemanggil. Kasir tidak boleh menerima data penjualan maupun "
            "prediksi; permintaan seperti itu ditolak di server."
        ),
    )
    data: Optional[RingkasanData] = Field(
        default=None,
        description="Data penjualan (opsional, dipakai bila pertanyaan menyangkut penjualan)"
    )
    riwayat: Optional[List[RiwayatHarian]] = Field(
        default=None,
        description=(
            "Minimal 7 hari terakhir (berurutan). Bila diisi, prediksi memakai "
            "lag terbaru; bila kosong, memakai riwayat di artefak model."
        ),
    )


class IntentInfo(BaseModel):
    intent: str
    confidence: float
    all_scores: dict


class IntentRequest(BaseModel):
    pertanyaan: str = Field(min_length=1, max_length=500)


class IntentResponse(IntentInfo):
    """Hasil klasifikasi + tujuan routing (bukti rubrik intent)."""

    pertanyaan: str
    backend: str
    tujuan: str = Field(
        description="rag | data_penjualan | kasir | pemilik_usaha | ditolak"
    )


class KeluhanEntri(BaseModel):
    tiket: str
    waktu: str
    teks: str
    status: str
    kanal: str
    confidence: Optional[float] = None
    diperbarui: Optional[str] = None


class KeluhanStatusUpdate(BaseModel):
    status: Literal["baru", "selesai"] = "selesai"


class KeluhanListResponse(BaseModel):
    jumlah: int
    keluhan: List[KeluhanEntri]


class ChatResponse(BaseModel):
    jawaban: str
    intent: str
    confidence: float
    sumber: Literal["llm", "template", "ditolak", "cache"]
    catatan: Optional[str] = None
    forecast: Optional[List[ForecastItem]] = Field(
        default=None, description="Diisi bila asisten memakai model prediksi"
    )
    tiket: Optional[str] = Field(
        default=None,
        description="Nomor tiket keluhan (KEL-YYYYMMDD-XXXX) bila intent=keluhan",
    )
