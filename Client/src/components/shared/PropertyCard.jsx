import { Bed, Bath, Maximize, MapPin } from "lucide-react";

export default function PropertyCard({ property }) {
  return (
    <article className="group cursor-pointer">
      {/* Image */}
      <div className="relative overflow-hidden rounded-2xl">
        <img
          src={property.cardUrl || property.thumbnailUrl || property.image}
          alt={property.title}
          loading="lazy"
          decoding="async"
          width="640"
          height="480"
          className="h-72 w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-neutral-900">
          {property.tag}
        </span>
      </div>

      {/* Info */}
      <div className="mt-5 space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="font-serif text-xl font-semibold text-neutral-900">
            {property.price}
          </p>
          <p className="text-xs text-neutral-500">{property.area} sqft</p>
        </div>
        <h3 className="font-medium text-neutral-800">{property.title}</h3>
        <p className="flex items-center gap-1.5 text-sm text-neutral-500">
          <MapPin size={14} /> {property.location}
        </p>
      </div>

      {/* Meta */}
      <div className="mt-4 flex items-center gap-6 border-t border-neutral-200 pt-4 text-sm text-neutral-600">
        <span className="flex items-center gap-1.5">
          <Bed size={16} /> {property.beds} Beds
        </span>
        <span className="flex items-center gap-1.5">
          <Bath size={16} /> {property.baths} Baths
        </span>
        <span className="flex items-center gap-1.5">
          <Maximize size={16} /> {property.area} ft²
        </span>
      </div>
    </article>
  );
}