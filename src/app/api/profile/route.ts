import { NextResponse } from "next/server";
import { z } from "zod";

import { respondWithDomainError } from "@/lib/domain/api-errors";
import { createProfile, updateUserProfile } from "@/lib/domain/profiles";
import { isRegistrationAccountKind } from "@/lib/domain/registration-account";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Sign in before creating a profile." }, { status: 401 });
    }

    const body = await request.json();

    if (!body.city || !String(body.city).trim()) {
      return NextResponse.json({ error: "Bulunduğunuz ili seçmeniz zorunludur." }, { status: 400 });
    }

    if (!body.district || !String(body.district).trim()) {
      return NextResponse.json({ error: "Bulunduğunuz ilçeyi seçmeniz zorunludur." }, { status: 400 });
    }

    const isLearner = body.accountKind === "student" || body.accountKind === "parent" || body.role === "student" || body.role === "parent";
    if (isLearner && (!body.gradeLevel || !String(body.gradeLevel).trim())) {
      return NextResponse.json({ error: "Öğrenci ve veli kayıtlarında sınıf seviyesi seçimi zorunludur." }, { status: 400 });
    }

    const profile = await createProfile(supabase, {
      fullName: body.fullName,
      role: body.role,
      accountKind: isRegistrationAccountKind(body.accountKind) ? body.accountKind : undefined,
      city: String(body.city).trim(),
      district: String(body.district).trim(),
      schoolName: body.schoolName ? String(body.schoolName).trim() : undefined,
      gradeLevel: body.gradeLevel ? String(body.gradeLevel).trim() : undefined,
    });

    return NextResponse.json({ data: profile }, { status: 201 });
  } catch (error) {
    const message = error instanceof z.ZodError
      ? "Enter a full name between 2 and 100 characters and choose student, parent or teacher."
      : error instanceof Error
        ? error.message
        : "Profile could not be created.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Sign in before updating your profile." }, { status: 401 });
    }

    const body = await request.json();
    const profile = await updateUserProfile(supabase, {
      fullName: body.fullName,
      bio: body.bio,
      city: typeof body.city === "string" ? body.city : undefined,
      websiteUrl: body.websiteUrl,
      youtubeUrl: body.youtubeUrl,
      instagramUrl: body.instagramUrl,
      avatarUrl: body.avatarUrl,
      coverUrl: body.coverUrl,
      isPrivate: typeof body.isPrivate === "boolean" ? body.isPrivate : undefined,
    });

    return NextResponse.json({ data: profile });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error:
            error.issues[0]?.message ||
            "Name must be 2-100 characters, bio under 500 characters, and avatar URL must be valid.",
        },
        { status: 400 },
      );
    }

    return respondWithDomainError(error, "Profile could not be updated.");
  }
}
