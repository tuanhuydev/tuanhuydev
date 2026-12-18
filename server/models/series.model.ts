import type { ISODateString } from "@lib/types";
import { readThumbnail, type StoredThumbnail } from "@app/resources/thumbnails/schema";
import { SeriesDocument } from "@server/mongo/series.document";

type SeriesConstructorInput = {
  name: string;
  slug: string;
  description?: string;
  thumbnail?: StoredThumbnail;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  deletedAt: ISODateString | null;
};

export type SeriesJSON = {
  id?: string;
  name: string;
  slug: string;
  description?: string;
  /**
   * An image or a scene. Absent means the default thumbnail: absent, not null, so a form that sends the
   * whole record back on save never overwrites the stored value.
   */
  thumbnail?: StoredThumbnail;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  deletedAt: ISODateString | null;
};

export class SeriesModel {
  public readonly _id?: string;

  public name: string;
  public slug: string;
  public description?: string;
  public thumbnail?: StoredThumbnail;
  public createdAt: ISODateString;
  public updatedAt: ISODateString;
  public deletedAt: ISODateString | null;

  constructor(input: SeriesConstructorInput, _id?: string) {
    this._id = _id;
    this.name = input.name;
    this.slug = input.slug;
    this.description = input.description;
    this.thumbnail = input.thumbnail;
    this.createdAt = input.createdAt ?? new Date().toISOString();
    this.updatedAt = input.updatedAt ?? new Date().toISOString();
    this.deletedAt = input.deletedAt ?? null;
  }

  static toModel(doc: SeriesDocument) {
    return new SeriesModel(
      {
        name: doc.name,
        slug: doc.slug,
        description: doc.description,
        thumbnail: readThumbnail(doc.thumbnail),
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        deletedAt: doc.deletedAt,
      },
      doc._id.toHexString(),
    );
  }

  toJSON(): SeriesJSON {
    return {
      id: this._id,
      name: this.name,
      slug: this.slug,
      description: this.description,
      ...(this.thumbnail && { thumbnail: this.thumbnail }),
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      deletedAt: this.deletedAt,
    };
  }

  isDeleted(): boolean {
    return this.deletedAt !== null;
  }
}
