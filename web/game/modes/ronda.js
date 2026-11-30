// Ronda Malam (bertahan gelombang Terjangkit bersama regu): belum dibuat. Terdaftar supaya lobi menampilkannya sebagai
// "Segera hadir" dan tidak bisa dipilih. Alur ronda hanya mengganti isi berkas ini (modes/index.js tidak disentuh).
export default {
  id: 'ronda', label: 'Ronda Malam', tag: 'Bertahan 10 gelombang Terjangkit', soon: true,
  info: () => ({ name: 'Ronda Malam', sub: 'Segera hadir', start: 'Segera hadir' }),
  create: null,
};
