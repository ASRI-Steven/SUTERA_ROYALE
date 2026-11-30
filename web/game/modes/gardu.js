// Sabotase Gardu (5 lawan 5, Penyusup vs Penjaga): belum dibuat. Terdaftar supaya lobi menampilkannya sebagai
// "Segera hadir" dan tidak bisa dipilih. Alur gardu hanya mengganti isi berkas ini (modes/index.js tidak disentuh).
export default {
  id: 'gardu', label: 'Sabotase Gardu', tag: '5 lawan 5 · pasang atau jinakkan Pengacau', soon: true,
  info: () => ({ name: 'Sabotase Gardu', sub: 'Segera hadir', start: 'Segera hadir' }),
  create: null,
};
