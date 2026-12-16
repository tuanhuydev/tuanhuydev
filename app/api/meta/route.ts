import BadRequestError from "@lib/commons/errors/BadRequestError";
import BaseError from "@lib/commons/errors/BaseError";
import UnauthorizedError from "@lib/commons/errors/UnauthorizedError";
import { authService } from "@server/services/AuthService";
import { metaService } from "@server/services/MetaService";
import Network from "@server/utils/network";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

export async function PUT(request: NextRequest) {
  const network = new Network(request);
  try {
    if (!(await authService.getCurrentUserProfile())) throw new UnauthorizedError("Unauthenticated user");

    const body = (await network.getBody()) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") throw new BadRequestError();

    const errors = await metaService.saveSettings(body);
    if (errors) return NextResponse.json({ success: false, errors }, { status: 400 });

    // Expire immediately: the next visit must show the new settings.
    revalidateTag("meta", { expire: 0 });
    revalidatePath("/", "layout");
    return network.successResponse(await metaService.getSettings());
  } catch (error) {
    console.error(error);
    return network.failResponse(error as BaseError);
  }
}
