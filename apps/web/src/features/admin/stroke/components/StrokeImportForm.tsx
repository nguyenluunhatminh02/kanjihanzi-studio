/**
 * Stroke data import dialog (PRD 21.3, 21.4).
 *
 * Three input modes — paste JSON, upload a file, or pick from the bundled
 * packages/stroke-data seed — plus provenance fields, a client-side
 * PRD 21.4 validation report, and a canvas preview before submitting.
 */
"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { ImportStrokeDataRequest, ScriptVariant } from "@kanjihanzi/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useImportStrokeData } from "@/lib/api/hooks/useAdmin";
import { SeedPicker } from "./SeedPicker";
import { ValidationReport } from "./ValidationReport";
import { StrokePreviewCanvas } from "./StrokePreviewCanvas";
import { validateImportDraft } from "../validation";
import type { SeedAsset, SeedCatalogEntry } from "../seed";

const importSchema = z.object({
  characterId: z.string().min(1, "Character ID is required"),
  scriptVariant: z.enum([
    "JAPANESE_KANJI",
    "CHINESE_SIMPLIFIED",
    "CHINESE_TRADITIONAL",
  ]),
  writingStandard: z.string().min(1, "Writing standard is required"),
  datasetVersion: z.string().min(1, "Dataset version is required"),
  strokeCount: z.coerce.number().int().positive(),
  sourceName: z.string().min(1, "Source name is required"),
  sourceUrl: z.string().url("Must be a valid URL").or(z.literal("")),
  sourceLicense: z.string().min(1, "License is required"),
  sourceNotes: z.string().optional(),
});

type ImportFormData = z.infer<typeof importSchema>;

type ImportMethod = "paste" | "upload" | "seed";

interface StrokeImportFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

/** Loose shape accepted from pasted / uploaded JSON payloads. */
interface RawStrokePayload {
  strokes?: unknown;
  coordinateSystem?: { width?: unknown; height?: unknown };
  strokeCount?: unknown;
}

function parsePayload(json: string): ImportStrokeDataRequest["strokes"] {
  const parsed = JSON.parse(json) as RawStrokePayload;
  if (!Array.isArray(parsed.strokes)) {
    throw new Error("Payload must contain a strokes array");
  }
  return parsed.strokes as ImportStrokeDataRequest["strokes"];
}

function readCoordinateSystem(
  json: string,
  fallback: { width: number; height: number }
): { width: number; height: number } {
  try {
    const parsed = JSON.parse(json) as RawStrokePayload;
    const cs = parsed.coordinateSystem;
    if (
      cs &&
      typeof cs.width === "number" &&
      typeof cs.height === "number" &&
      cs.width > 0 &&
      cs.height > 0
    ) {
      return { width: cs.width, height: cs.height };
    }
  } catch {
    // fall through to default
  }
  return fallback;
}

export function StrokeImportForm({
  open,
  onOpenChange,
  onSuccess,
}: StrokeImportFormProps) {
  const [importMethod, setImportMethod] = useState<ImportMethod>("paste");
  const [jsonInput, setJsonInput] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [draftStrokes, setDraftStrokes] = useState<
    ImportStrokeDataRequest["strokes"] | null
  >(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm<ImportFormData>({
    resolver: zodResolver(importSchema),
    defaultValues: {
      characterId: "",
      scriptVariant: "JAPANESE_KANJI",
      writingStandard: "",
      datasetVersion: "",
      strokeCount: 1,
      sourceName: "",
      sourceUrl: "",
      sourceLicense: "",
      sourceNotes: "",
    },
  });

  const values = useWatch({ control });
  const importMutation = useImportStrokeData();

  /** Build the full import request from form fields + current draft strokes. */
  const draftRequest = useMemo<ImportStrokeDataRequest | null>(() => {
    if (!draftStrokes) return null;
    return {
      characterId: values.characterId ?? "",
      scriptVariant: (values.scriptVariant ?? "JAPANESE_KANJI") as ScriptVariant,
      writingStandard: values.writingStandard ?? "",
      datasetVersion: values.datasetVersion ?? "",
      coordinateSystem: { width: 1000, height: 1000 },
      strokeCount: draftStrokes.length,
      strokes: draftStrokes,
      source: {
        name: values.sourceName ?? "",
        url: values.sourceUrl || undefined,
        license: values.sourceLicense ?? "",
        notes: values.sourceNotes,
      },
    };
  }, [
    draftStrokes,
    values.characterId,
    values.scriptVariant,
    values.writingStandard,
    values.datasetVersion,
    values.sourceName,
    values.sourceUrl,
    values.sourceLicense,
    values.sourceNotes,
  ]);

  const draftValidation = useMemo(
    () => (draftRequest ? validateImportDraft(draftRequest) : null),
    [draftRequest]
  );

  const applyParsedJson = (json: string) => {
    setParseError(null);
    try {
      const strokes = parsePayload(json);
      setDraftStrokes(strokes);
      setValue("strokeCount", strokes.length, { shouldValidate: true });
    } catch (error) {
      setDraftStrokes(null);
      setParseError(
        error instanceof Error ? error.message : "Invalid JSON payload"
      );
    }
  };

  const handlePasteChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const next = event.target.value;
    setJsonInput(next);
    if (next.trim() === "") {
      setDraftStrokes(null);
      setParseError(null);
      return;
    }
    applyParsedJson(next);
  };

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = String(e.target?.result ?? "");
      setJsonInput(content);
      applyParsedJson(content);
    };
    reader.onerror = () => setParseError("Failed to read file");
    reader.readAsText(file);
  };

  const handleSeedSelect = (
    entry: SeedCatalogEntry,
    asset: SeedAsset,
    request: ImportStrokeDataRequest
  ) => {
    setParseError(null);
    setDraftStrokes(request.strokes);
    setValue("characterId", entry.characterId, { shouldValidate: true });
    setValue("scriptVariant", entry.scriptVariant, { shouldValidate: true });
    setValue("writingStandard", entry.writingStandard, {
      shouldValidate: true,
    });
    setValue("datasetVersion", entry.datasetVersion, { shouldValidate: true });
    setValue("strokeCount", request.strokeCount, { shouldValidate: true });
    setValue("sourceName", asset.source.name, { shouldValidate: true });
    setValue("sourceLicense", asset.source.license ?? "UNVERIFIED-SEED", {
      shouldValidate: true,
    });
    setValue("sourceNotes", asset.source.notes ?? "", {
      shouldValidate: true,
    });
  };

  const resetAll = () => {
    reset();
    setJsonInput("");
    setDraftStrokes(null);
    setParseError(null);
    setImportMethod("paste");
  };

  const close = () => {
    onOpenChange(false);
    resetAll();
  };

  const onSubmit = async (data: ImportFormData) => {
    if (!draftStrokes || !draftRequest) {
      setParseError("Load stroke geometry before importing");
      return;
    }

    try {
      await importMutation.mutateAsync({
        ...draftRequest,
        characterId: data.characterId,
        scriptVariant: data.scriptVariant,
        writingStandard: data.writingStandard,
        datasetVersion: data.datasetVersion,
        strokeCount: draftStrokes.length,
        coordinateSystem: readCoordinateSystem(jsonInput, {
          width: 1000,
          height: 1000,
        }),
        source: {
          name: data.sourceName,
          url: data.sourceUrl || undefined,
          license: data.sourceLicense,
          notes: data.sourceNotes,
        },
      });
      close();
      onSuccess?.();
    } catch (error) {
      setParseError(
        error instanceof Error ? error.message : "Import request failed"
      );
    }
  };

  const canSubmit =
    !!draftStrokes &&
    draftStrokes.length > 0 &&
    (draftValidation?.valid ?? false) &&
    !importMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import stroke data</DialogTitle>
          <DialogDescription>
            Paste or upload internal-format JSON, or pick a bundled seed asset.
            Geometry is validated against PRD 21.4 before import.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Tabs
            value={importMethod}
            onValueChange={(value) => setImportMethod(value as ImportMethod)}
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="paste">Paste JSON</TabsTrigger>
              <TabsTrigger value="upload">Upload file</TabsTrigger>
              <TabsTrigger value="seed">Seed catalog</TabsTrigger>
            </TabsList>

            <TabsContent value="paste" className="space-y-2">
              <Label htmlFor="import-json">Stroke data JSON</Label>
              <Textarea
                id="import-json"
                placeholder='{"strokes":[{"index":0,"centerline":[{"x":0.1,"y":0.1},…]}]}'
                value={jsonInput}
                onChange={handlePasteChange}
                className="min-h-40 font-mono text-xs"
                spellCheck={false}
              />
            </TabsContent>

            <TabsContent value="upload" className="space-y-2">
              <Label htmlFor="import-file">JSON file</Label>
              <Input
                id="import-file"
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
              />
              {jsonInput && (
                <p className="text-xs text-muted-foreground">
                  Loaded {jsonInput.length} characters — switch to Paste JSON to
                  edit.
                </p>
              )}
            </TabsContent>

            <TabsContent value="seed" className="space-y-2">
              <SeedPicker onSelect={handleSeedSelect} />
            </TabsContent>
          </Tabs>

          {parseError && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {parseError}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="characterId">Character ID</Label>
              <Input id="characterId" {...register("characterId")} />
              {errors.characterId && (
                <p className="text-xs text-destructive">
                  {errors.characterId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="scriptVariant">Script variant</Label>
              <Select
                value={values.scriptVariant}
                onValueChange={(value) =>
                  setValue("scriptVariant", value as ScriptVariant, {
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger id="scriptVariant">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="JAPANESE_KANJI">Japanese Kanji</SelectItem>
                  <SelectItem value="CHINESE_SIMPLIFIED">
                    Chinese Simplified
                  </SelectItem>
                  <SelectItem value="CHINESE_TRADITIONAL">
                    Chinese Traditional
                  </SelectItem>
                </SelectContent>
              </Select>
              {errors.scriptVariant && (
                <p className="text-xs text-destructive">
                  {errors.scriptVariant.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="writingStandard">Writing standard</Label>
              <Input
                id="writingStandard"
                placeholder="JAPANESE_STANDARD"
                {...register("writingStandard")}
              />
              {errors.writingStandard && (
                <p className="text-xs text-destructive">
                  {errors.writingStandard.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="datasetVersion">Dataset version</Label>
              <Input
                id="datasetVersion"
                placeholder="seed-2026.01"
                {...register("datasetVersion")}
              />
              {errors.datasetVersion && (
                <p className="text-xs text-destructive">
                  {errors.datasetVersion.message}
                </p>
              )}
            </div>
          </div>

          <fieldset className="space-y-4 rounded-lg border p-4">
            <legend className="px-1 text-sm font-semibold">
              Source provenance (PRD 21.2)
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sourceName">Source name</Label>
                <Input id="sourceName" {...register("sourceName")} />
                {errors.sourceName && (
                  <p className="text-xs text-destructive">
                    {errors.sourceName.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sourceLicense">License</Label>
                <Input
                  id="sourceLicense"
                  placeholder="CC-BY-4.0 / UNVERIFIED-SEED"
                  {...register("sourceLicense")}
                />
                {errors.sourceLicense && (
                  <p className="text-xs text-destructive">
                    {errors.sourceLicense.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="sourceUrl">Source URL</Label>
                <Input
                  id="sourceUrl"
                  type="url"
                  placeholder="https://…"
                  {...register("sourceUrl")}
                />
                {errors.sourceUrl && (
                  <p className="text-xs text-destructive">
                    {errors.sourceUrl.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="sourceNotes">Attribution / notes</Label>
                <Textarea
                  id="sourceNotes"
                  rows={2}
                  {...register("sourceNotes")}
                />
              </div>
            </div>
          </fieldset>

          {draftValidation && (
            <ValidationReport
              issues={draftValidation.issues}
              valid={draftValidation.valid}
            />
          )}

          {draftStrokes && draftStrokes.length > 0 && (
            <StrokePreviewCanvas
              strokeData={{
                characterId: values.characterId ?? "draft",
                scriptVariant: (values.scriptVariant ??
                  "JAPANESE_KANJI") as ScriptVariant,
                writingStandard: values.writingStandard ?? "",
                datasetVersion: values.datasetVersion ?? "draft",
                coordinateSystem: { width: 1000, height: 1000 },
                strokeCount: draftStrokes.length,
                strokes: draftStrokes,
              }}
            />
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {importMutation.isPending ? "Importing…" : "Import"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
