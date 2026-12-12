import * as Slider from "@radix-ui/react-slider";

interface Props {
  minYear: number;
  maxYear: number;
  selectableMinYear: number;
  selectableMaxYear: number;
  value: [number, number];
  onChange: (range: [number, number]) => void;
}

export default function YearRangeSelector({
  minYear,
  maxYear,
  selectableMinYear,
  selectableMaxYear,
  value,
  onChange,
}: Props) {
  const hasRange = minYear < maxYear;

  const selectableRange = selectableMaxYear > selectableMinYear;

  const leftPercent =
    ((selectableMinYear - minYear) / (maxYear - minYear)) * 100;

  const widthPercent =
    ((selectableMaxYear - selectableMinYear) / (maxYear - minYear)) * 100;

  return (
    <section>
      <div className="flex justify-between items-center mb-5">
        <h3 className="text-white font-semibold">Années musicales</h3>

        <span className="text-gray-500 text-xs">
          Catalogue : {minYear} – {maxYear}
        </span>
      </div>

      <div className="px-3">
        {hasRange ? (
          <div className="relative h-5 flex items-center">
            {/* Piste complète du catalogue */}
            <div className="absolute w-full h-2 bg-[#30303d] rounded-full" />

            {/* Slider limité à la période des genres */}
            {selectableRange && (
              <Slider.Root
                className="absolute h-5 flex items-center select-none touch-none"
                style={{
                  left: `${leftPercent}%`,
                  width: `${widthPercent}%`,
                }}
                min={selectableMinYear}
                max={selectableMaxYear}
                step={1}
                minStepsBetweenThumbs={0}
                value={value}
                onValueChange={(nextValue) => {
                  if (nextValue.length === 2) {
                    onChange([nextValue[0], nextValue[1]]);
                  }
                }}
              >
                <Slider.Track className="relative grow h-2 bg-transparent rounded-full">
                  <Slider.Range className="absolute h-full bg-purple-600 rounded-full" />
                </Slider.Track>

                <Slider.Thumb
                  aria-label="Année minimale"
                  className="block w-5 h-5 bg-white border-4 border-purple-500 rounded-full shadow cursor-grab focus:outline-none focus:ring-2 focus:ring-purple-400"
                />

                <Slider.Thumb
                  aria-label="Année maximale"
                  className="block w-5 h-5 bg-white border-4 border-purple-500 rounded-full shadow cursor-grab focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
              </Slider.Root>
            )}
          </div>
        ) : (
          <div className="h-5 flex items-center">
            <div className="w-full h-2 bg-purple-600 rounded-full" />
          </div>
        )}

        <div className="flex justify-between mt-4">
          <span className="text-white font-semibold">{value[0]}</span>

          <span className="text-white font-semibold">{value[1]}</span>
        </div>

        <p className="text-gray-500 text-xs mt-3">
          Période disponible selon les genres sélectionnés : {selectableMinYear}{" "}
          – {selectableMaxYear}
        </p>
      </div>
    </section>
  );
}
