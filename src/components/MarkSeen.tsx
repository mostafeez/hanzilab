"use client";
import { useEffect } from "react";
import { markPaymentSeen } from "@/app/control-center/manage-actions";
/** Marks a payment as seen when an admin really opens it (a client effect, so background prefetching never clears the unread dot). */
export default function MarkSeen({ id }: { id: string }) { useEffect(() => { markPaymentSeen(id).catch(() => {}); }, [id]); return null; }
