import { LinkButton } from "@/src/components/ui";

/** Trang quên / đặt lại mật khẩu khi chỉ còn đăng nhập Google (BR-41: chưa gửi được email). */
export function GoogleOnlyNotice() {
  return (
    <>
      <p className="text-gray-800">
        Hiện Eat2Save chỉ cho đăng nhập bằng tài khoản Google nên bạn không cần mật khẩu riêng. Nếu quên mật khẩu Google, hãy{" "}
        <a href="https://accounts.google.com/signin/recovery" target="_blank" rel="noreferrer" className="font-semibold text-brand-800 underline">
          khôi phục tài khoản Google<span className="sr-only"> (mở trang mới)</span>
        </a>
        .
      </p>
      <LinkButton href="/dang-nhap" className="mt-4 w-full">
        Đăng nhập bằng Google
      </LinkButton>
    </>
  );
}
