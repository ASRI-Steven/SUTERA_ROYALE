/* =====================================================================================
   READ-ONLY, OPSIONAL. Daftar jenis keluhan aktif, untuk menyetel tabel kata kunci kategori game
   (bff/internal/gamelive/gamelive.go, katTable; rancangan zona-banjir §3.3, §3.5 aturan 6).
   Dijalankan oleh Steven di TownshipDB dev (eksekutor tidak menjalankannya).
   Nama jenis keluhan bukan data pribadi. Kirim hasilnya (dua kolom) ke sesi berikut, atau cocokkan
   sendiri dengan log BFF "jenis keluhan yang jatuh ke kategori \"lain\"".
   ===================================================================================== */
USE TownshipDB;
GO
SELECT IDX_M_ComplaintType, ComplaintTypeName
FROM M_ComplaintType WITH(NOLOCK)
WHERE RecordStatus = 'A'
ORDER BY ComplaintTypeName;
