import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('backend/ShopGiay.Api');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');
const write = (file, text) => fs.writeFileSync(path.join(root, file), text);
const repos = Object.fromEntries(['Account', 'Cart', 'Catalog', 'Inventory', 'Order', 'Promotion', 'Return'].map(name => [name, read(`Infrastructure/Repositories/${name}Repository.cs`)]));
function method(repo, name, parameter = '') {
  const block = repos[repo].split(/(?=    \/\/)/).find(block => block.includes(` ${name}(SqlSession db`) && (!parameter || block.includes(parameter)));
  if (!block) throw Error(`Missing ${repo}.${name}`);
  return block.replace(/\n}\s*$/, '').trimEnd().replace('    public ', '    public static ');
}
const additions = new Map();
function add(entity, text) { additions.set(entity, [...(additions.get(entity) || []), text]); }
function move(repo, name, entity, renamed = name, parameter = '') {
  add(entity, method(repo, name, parameter).replace(` ${name}(`, ` ${renamed}(`));
}
add('TaiKhoan', repos.Account.slice(repos.Account.indexOf('    private const string AccountFields'), repos.Account.indexOf('    // Tìm tài khoản')) .trimEnd().replace(/    public sealed record DongNhanDien[^\n]*\n?/, ''));
for (const name of ['TimDangNhap','KhoaHoatDong','Them','LuuHoSo','LuuQuanTri','LuuMatKhau']) move('Account', name, 'TaiKhoan');
move('Account','KhoaTaiKhoan','TaiKhoan','KhoaDeQuanTri');
for (const [name, dest, renamed] of [['ThemPhien','PhienDangNhap','Them'],['KhoaPhien','PhienDangNhap','Khoa'],['LuuPhien','PhienDangNhap','Luu'],['KhoaMa','DatLaiMatKhau','Khoa'],['ThemMa','DatLaiMatKhau','Them'],['LuuMa','DatLaiMatKhau','Luu']]) move('Account',name,dest,renamed);
for (const name of ['LayHoacTao','NapChiTiet','XoaDong','LamTrong']) move('Cart',name,'GioHang');
move('Cart','LuuDong','ChiTietGioHang','Luu');
move('Cart','TonDangBan','TonKho');
for (const name of ['Khoa','KhoaTheoMa','Them','Luu']) move('Promotion',name,'KhuyenMai');
for (const name of ['Them','Khoa','Luu']) move('Return',name,'YeuCauDoiTra');
for (const name of ['KhoaDong','LuuDuyet','LuuNhanHang']) move('Return',name,'ChiTietDoiTra');
move('Return','KhoaKhoanHoan','HoanTien','Khoa');
move('Return','LuuKhoanHoan','HoanTien','Luu');
move('Return','ThemDanhGia','DanhGia','Them');
for (const [name, entity, renamed] of [['KhoaSanPham','SanPham','KhoaDeCapNhat'],['ThemSanPham','SanPham','Them'],['KhoaBienThe','BienTheSanPham','Khoa'],['ThemBienThe','BienTheSanPham','Them']]) move('Catalog',name,entity,renamed);
for (const [entity,param] of [['SanPham','SanPham p'],['BienTheSanPham','BienTheSanPham b']]) for (const name of ['LuuThongTin','LuuTrangThai']) move('Catalog',name,entity,name,param);
for (const [entity,id,column] of [['DanhMuc','DanhMucID','TenDanhMuc'],['ThuongHieu','ThuongHieuID','TenThuongHieu']]) {
  add(entity, `    // Lưu phân loại trong giao dịch do Control cung cấp.\n    public static async Task<long> Luu(SqlSession db,${entity} item)\n    {\n        if (item.${id} == 0)\n            return await db.Insert("INSERT INTO ${entity}(${column},MoTa,DangHoatDong,LaBanNhap) VALUES(?,?,?,?)",\n                item.${column},item.MoTa,item.DangHoatDong,item.LaBanNhap);\n        await db.Execute("UPDATE ${entity} SET ${column}=?,DangHoatDong=?,LaBanNhap=?,NgayCapNhat=UTC_TIMESTAMP() WHERE ${id}=?",\n            item.${column},item.DangHoatDong,item.LaBanNhap,item.${id});\n        return item.${id};\n    }`);
}
move('Inventory','KhoaPhieu','PhieuKho','Khoa');
move('Inventory','TaiDongPhieu','ChiTietPhieuKho','KhoaTheoPhieu');
move('Inventory','LuuTrangThai','PhieuKho');
// These two source methods are already static.
for (const name of ['KhoaTon','LuuTon']) add('TonKho', method('Inventory',name).replace('public static static ', 'public static ').replace(` ${name}(`, ` ${name === 'KhoaTon' ? 'Khoa' : 'Luu'}(`));
for (const name of ['TaiDeCapNhat','LuuHuyDon','ThemDon','LuuTienDo','LuuVanChuyen','LuuHoanGiao','KhoaDeThuTien','KhoaDeDoiSoatTre']) move('Order',name,'DonHang',name === 'TaiDeCapNhat' ? 'KhoaDeCapNhat' : name === 'ThemDon' ? 'Them' : name);
move('Order','ThemDong','ChiTietDonHang','Them');
move('Order','ThemPhanBo','PhanBoTonKho','Them');
move('Order','KhoaPhanBoDangGiu','PhanBoTonKho','KhoaDangGiu');
move('Order','LuuPhanBo','PhanBoTonKho','Luu');
for (const [name,renamed] of [['ThemThanhToan','Them'],['KhoaThanhToan','Khoa'],['KhoaThanhToanCuoi','KhoaCuoiCuaDon'],['LuuXacNhanThu','LuuXacNhan']]) move('Order',name,'ThanhToan',renamed);
for (const [entity, blocks] of additions) {
  const file = `Entity/${entity}.cs`;
  const source = read(file);
  if (source.includes('using ShopGiay.Infrastructure;')) throw Error(`Unexpected existing persistence: ${entity}`);
  const end = source.lastIndexOf('}');
  write(file, 'using ShopGiay.Infrastructure;\n\n' + source.slice(0,end).trimEnd() + '\n\n' + blocks.join('\n\n') + '\n}\n');
}
function replace(file, from, to) {
  const source = read(file);
  if (!source.includes(from)) throw Error(`Missing replacement ${file}: ${from}`);
  write(file,source.replaceAll(from,to));
}
const callers = {
  AuthControl: { TimDangNhap:'TaiKhoan.TimDangNhap', Them:'TaiKhoan.Them', KhoaHoatDong:'TaiKhoan.KhoaHoatDong', LuuHoSo:'TaiKhoan.LuuHoSo', LuuMatKhau:'TaiKhoan.LuuMatKhau', ThemPhien:'PhienDangNhap.Them', KhoaPhien:'PhienDangNhap.Khoa', LuuPhien:'PhienDangNhap.Luu', KhoaMa:'DatLaiMatKhau.Khoa', ThemMa:'DatLaiMatKhau.Them', LuuMa:'DatLaiMatKhau.Luu' },
  UserControl: { KhoaTaiKhoan:'TaiKhoan.KhoaDeQuanTri', Them:'TaiKhoan.Them', LuuQuanTri:'TaiKhoan.LuuQuanTri' }
};
for (const [control,map] of Object.entries(callers)) for (const [name,to] of Object.entries(map)) replace(`Control/${control}.cs`,`accounts.${name}(`,`${to}(`);
for (const name of ['AuthControl','UserControl','SessionControl']) replace(`Control/${name}.cs`,',AccountRepository accounts','');
replace('Control/SessionControl.cs','accounts.NhanDien(','NhanDien(');
const identityRecord = repos.Account.match(/    public sealed record DongNhanDien[^\n]*/)[0].replace('public sealed','private sealed');
const identityMethod = method('Account','NhanDien').replace('public static','private static');
{
  const file = 'Control/SessionControl.cs', source = read(file), end = source.lastIndexOf('}');
  write(file,source.slice(0,end).trimEnd() + '\n\n' + identityRecord + '\n\n' + identityMethod + '\n}\n');
}
replace('Control/CartControl.cs', 'using ShopGiay.Infrastructure;', 'using ShopGiay.Entity;\nusing ShopGiay.Infrastructure;');
replace('Control/CartControl.cs', ',CartRepository carts', '');
for (const [name,to] of Object.entries({DocHienThi:'DocHienThi',LayHoacTao:'GioHang.LayHoacTao',TonDangBan:'TonKho.TonDangBan',NapChiTiet:'GioHang.NapChiTiet',LuuDong:'ChiTietGioHang.Luu',XoaDong:'GioHang.XoaDong'})) replace('Control/CartControl.cs',`carts.${name}(`,`${to}(`);
{
  const file='Control/CartControl.cs',source=read(file),end=source.lastIndexOf('}');
  write(file,source.slice(0,end).trimEnd()+'\n\n'+method('Cart','DocHienThi').replace('public static','private static')+'\n}\n');
}
replace('Control/CheckoutControl.cs',',CartRepository carts,\n    PromotionRepository promotions,OrderRepository orders','');
replace('Control/CheckoutControl.cs','carts.LayHoacTao(','GioHang.LayHoacTao(');
replace('Control/CheckoutControl.cs','carts.LamTrong(','GioHang.LamTrong(');
replace('Control/CheckoutControl.cs','promotions.KhoaTheoMa(','KhuyenMai.KhoaTheoMa(');
replace('Control/PromotionControl.cs',',PromotionRepository promotions','');
for (const name of ['Khoa','Them','Luu']) replace('Control/PromotionControl.cs',`promotions.${name}(`,`KhuyenMai.${name}(`);
replace('Control/ReturnControl.cs',',ReturnRepository returns,OrderRepository orders','');
for (const [name,to] of Object.entries({ThemDanhGia:'DanhGia.Them',Them:'YeuCauDoiTra.Them',Khoa:'YeuCauDoiTra.Khoa',KhoaDong:'ChiTietDoiTra.KhoaDong',LuuDuyet:'ChiTietDoiTra.LuuDuyet',LuuNhanHang:'ChiTietDoiTra.LuuNhanHang',Luu:'YeuCauDoiTra.Luu',KhoaKhoanHoan:'HoanTien.Khoa',LuuKhoanHoan:'HoanTien.Luu'})) replace('Control/ReturnControl.cs',`returns.${name}(`,`${to}(`);
replace('Control/OrderControl.cs',',OrderRepository orders','');
const orderMap={TaiDeCapNhat:'DonHang.KhoaDeCapNhat',LuuHuyDon:'DonHang.LuuHuyDon',ThemDon:'DonHang.Them',ThemDong:'ChiTietDonHang.Them',ThemPhanBo:'PhanBoTonKho.Them',KhoaPhanBoDangGiu:'PhanBoTonKho.KhoaDangGiu',LuuPhanBo:'PhanBoTonKho.Luu',LuuTienDo:'DonHang.LuuTienDo',LuuVanChuyen:'DonHang.LuuVanChuyen',LuuHoanGiao:'DonHang.LuuHoanGiao',ThemThanhToan:'ThanhToan.Them',KhoaDeThuTien:'DonHang.KhoaDeThuTien',KhoaDeDoiSoatTre:'DonHang.KhoaDeDoiSoatTre',KhoaThanhToan:'ThanhToan.Khoa',KhoaThanhToanCuoi:'ThanhToan.KhoaCuoiCuaDon',LuuXacNhanThu:'ThanhToan.LuuXacNhan'};
for (const control of ['OrderControl','CheckoutControl','ReturnControl']) {
  const file=`Control/${control}.cs`;
  for (const [name,to] of Object.entries(orderMap)) if (read(file).includes(`orders.${name}(`)) replace(file,`orders.${name}(`,`${to}(`);
}
replace('Control/InventoryControl.cs','using ShopGiay.Infrastructure;','using ShopGiay.Entity;\nusing ShopGiay.Infrastructure;');
replace('Control/InventoryControl.cs',',InventoryRepository inventory','');
for (const [name,to] of Object.entries({KhoaPhieu:'PhieuKho.Khoa',TaiDongPhieu:'ChiTietPhieuKho.KhoaTheoPhieu',LuuTrangThai:'PhieuKho.LuuTrangThai'})) replace('Control/InventoryControl.cs',`inventory.${name}(`,`${to}(`);
replace('Infrastructure/StockLedger.cs','namespace ShopGiay.Infrastructure;','using ShopGiay.Entity;\n\nnamespace ShopGiay.Infrastructure;');
for (const file of ['Control/InventoryControl.cs','Control/CheckoutControl.cs','Infrastructure/StockLedger.cs']) replace(file,'InventoryRepository.KhoaTon(','TonKho.Khoa(');
replace('Infrastructure/StockLedger.cs','InventoryRepository.LuuTon(','TonKho.Luu(');
replace('Control/CatalogManagement.cs',',CatalogRepository catalog','');
for (const [name,to] of Object.entries({ThemSanPham:'SanPham.Them',KhoaSanPham:'SanPham.KhoaDeCapNhat',ThemBienThe:'BienTheSanPham.Them',KhoaBienThe:'BienTheSanPham.Khoa',LuuDanhMuc:'DanhMuc.Luu',LuuThuongHieu:'ThuongHieu.Luu'})) replace('Control/CatalogManagement.cs',`catalog.${name}(`,`${to}(`);
for (const name of ['LuuThongTin','LuuTrangThai']) {
  replace('Control/CatalogManagement.cs',`catalog.${name}(db,p)`,`SanPham.${name}(db,p)`);
  replace('Control/CatalogManagement.cs',`catalog.${name}(db,old)`,`BienTheSanPham.${name}(db,old)`);
}
{
  const file='Program.cs';
  write(file,read(file).replace(/^builder\.Services\.AddScoped<\w+Repository>\(\);\n/gm,''));
}
console.log(`Moved persistence into ${additions.size} entities and rewired callers. SQL and transaction boundaries retained.`);
