"""Ringkasan berbasis template (tanpa LLM) untuk cadangan saat LLM gagal."""
from .schemas import RingkasanData


def rp(n: int) -> str:
    return "Rp" + f"{n:,}".replace(",", ".")


def template_summary(d: RingkasanData) -> str:
    baris = [
        f"Periode {d.periode_mulai} s.d. {d.periode_selesai}: omzet {rp(d.total_omzet)} "
        f"dari {d.jumlah_transaksi} transaksi (rata-rata {rp(d.rata_rata_per_transaksi)} per transaksi)."
    ]
    if d.produk_terlaris:
        top = ", ".join(f"{p.nama} ({p.jumlah_terjual} terjual)" for p in sorted(d.produk_terlaris, key=lambda x: -x.jumlah_terjual)[:3])
        baris.append(f"Produk terlaris: {top}.")
    if d.komposisi_kanal:
        k = max(d.komposisi_kanal, key=d.komposisi_kanal.get)
        baris.append(f"Kanal terbanyak: {k} ({d.komposisi_kanal[k]} transaksi).")
    if d.komposisi_pembayaran:
        p = max(d.komposisi_pembayaran, key=d.komposisi_pembayaran.get)
        baris.append(f"Pembayaran terbanyak: {p} ({d.komposisi_pembayaran[p]} transaksi).")
    if d.prediksi_7_hari:
        total = sum(x.omzet for x in d.prediksi_7_hari)
        teks = f"Estimasi omzet {len(d.prediksi_7_hari)} hari ke depan: {rp(total)} (estimasi, bukan kepastian"
        if d.model_prediksi and d.model_prediksi.mape is not None:
            teks += f"; rata-rata meleset sekitar {d.model_prediksi.mape:g}%"
        porsi = [x.estimasi_porsi for x in d.prediksi_7_hari if x.estimasi_porsi is not None]
        if porsi:
            teks += f"; total sekitar {sum(porsi)} porsi"
        baris.append(teks + ").")
    if d.estimasi_stok_7_hari:
        s = ", ".join(f"{x.bahan} {x.kebutuhan:g} {x.satuan}" for x in d.estimasi_stok_7_hari[:5])
        baris.append(f"Estimasi kebutuhan bahan 7 hari: {s}.")
    baris.append("(Ringkasan otomatis berbasis template karena asisten AI sedang tidak tersedia.)")
    return "\n".join(baris)
