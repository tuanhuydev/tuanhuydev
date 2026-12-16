import Loader from "@resources/components/common/Loader";

export default async function Page() {
  return (
    <div className="flex h-screen w-screen items-center justify-center overflow-hidden">
      <Loader />
    </div>
  );
}
