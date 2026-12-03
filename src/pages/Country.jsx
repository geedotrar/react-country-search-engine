import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router";
import IntersectIcon from "../assets/svg/Intersect.svg";
import arrowLeft from "../assets/svg/akar-icons_arrow-left.svg";
import InlineLoader from "../components/InlineLoader";
import {
  getCountriesByCallingCode,
  getCountriesByCurrency,
  getCountryByName,
  isSafeHttpsUrl,
} from "../api/countries";

const Country = () => {
  const navigate = useNavigate();
  const { countryName } = useParams();
  const [country, setCountry] = useState(null);
  const [callingCodeCountries, setCallingCodeCountries] = useState([]);
  const [currencyCountries, setCurrencyCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCallingCodeTooltip, setShowCallingCodeTooltip] = useState(false);
  const [showCurrencyTooltip, setShowCurrencyTooltip] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const fetchData = async () => {
      setLoading(true);
      setError(null);
      setCountry(null);
      setCallingCodeCountries([]);
      setCurrencyCountries([]);

      try {
        const loadedCountry = await getCountryByName(countryName, controller.signal);
        if (controller.signal.aborted) return;

        setCountry(loadedCountry);

        const rawCallingCode = loadedCountry.idd?.suffixes?.[0]
          ? `${loadedCountry.idd.root ?? ""}${loadedCountry.idd.suffixes[0]}`.replace("+", "")
          : "";
        const firstCurrencyCode = loadedCountry.currencies
          ? Object.keys(loadedCountry.currencies)[0]
          : "";

        const [callingResult, currencyResult] = await Promise.allSettled([
          rawCallingCode
            ? getCountriesByCallingCode(rawCallingCode, controller.signal)
            : Promise.resolve([]),
          firstCurrencyCode
            ? getCountriesByCurrency(firstCurrencyCode, controller.signal)
            : Promise.resolve([]),
        ]);

        if (controller.signal.aborted) return;

        if (callingResult.status === "fulfilled") {
          setCallingCodeCountries(callingResult.value);
        }
        if (currencyResult.status === "fulfilled") {
          setCurrencyCountries(currencyResult.value);
        }
      } catch (err) {
        if (axios.isCancel(err) || err.name === "CanceledError" || controller.signal.aborted) {
          return;
        }
        setError("Country data not found.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      controller.abort();
    };
  }, [countryName]);

  if (loading) return <InlineLoader />;

  if (error || !country) {
    return (
      <div className="container mx-auto px-4 py-10 min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-white to-gray-100">
        <p className="text-red-500 text-lg mb-6" role="alert">
          {error || "Country data not found."}
        </p>
        <button
          type="button"
          className="flex items-center bg-violet-500 hover:bg-violet-600 transition-colors rounded-xl px-4 py-2 text-white cursor-pointer shadow-md"
          onClick={() => navigate("/")}
        >
          <img src={arrowLeft} alt="" aria-hidden="true" className="w-4 h-4 mr-2" />
          <span className="text-base sm:text-lg font-medium">Back to Homepage</span>
        </button>
      </div>
    );
  }

  const altSpellings = Array.isArray(country.altSpellings) ? country.altSpellings : [];
  const flagSrc = isSafeHttpsUrl(country.flags?.png)
    ? country.flags.png
    : isSafeHttpsUrl(country.flags?.svg)
      ? country.flags.svg
      : null;
  const flagAlt = country.flags?.alt || `${country.name?.common ?? "Country"} flag`;
  const callingCode = country.idd?.suffixes?.[0]
    ? `${country.idd.root ?? ""}${country.idd.suffixes[0]}`.replace("+", "")
    : "N/A";
  const currency = country.currencies ? Object.keys(country.currencies).join(", ") : "N/A";
  const latLong =
    Array.isArray(country.latlng) && country.latlng.length >= 2
      ? `${country.latlng[0].toFixed(1)}, ${country.latlng[1].toFixed(1)}`
      : "N/A";
  const capital = Array.isArray(country.capital)
    ? country.capital.join(", ")
    : country.capital || "N/A";

  return (
    <div className="container mx-auto px-4 py-10 relative min-h-screen bg-gradient-to-b from-white to-gray-100">
      <div className="flex items-center mb-8">
        <button
          type="button"
          className="flex items-center bg-violet-500 hover:bg-violet-600 transition-colors rounded-xl px-4 py-2 text-white cursor-pointer shadow-md"
          onClick={() => navigate("/")}
        >
          <img src={arrowLeft} alt="" aria-hidden="true" className="w-4 h-4 mr-2" />
          <span className="text-base sm:text-lg font-medium">Back to Homepage</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-6">
        <h1 className="text-4xl lg:text-6xl font-bold text-gray-800 tracking-tight">
          {country.name?.common}
        </h1>
        {flagSrc && (
          <img className="w-14 h-10 rounded-md shadow object-cover" src={flagSrc} alt={flagAlt} />
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        {altSpellings.slice(0, 3).map((alt, idx) => (
          <span
            key={`${alt}-${idx}`}
            className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-3 py-1 rounded-full shadow-sm"
          >
            {alt}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-white shadow-lg rounded-2xl p-6 relative overflow-hidden">
          <h2 className="text-lg font-medium text-gray-700 mb-2">LatLong</h2>
          <p className="text-violet-600 text-3xl font-bold">{latLong}</p>
          <img
            className="w-[300px] absolute bottom-2 right-2 opacity-30"
            src={IntersectIcon}
            alt=""
            aria-hidden="true"
          />
        </div>

        <div className="bg-white shadow-lg rounded-2xl p-6">
          <h2 className="text-lg font-medium text-gray-700 mb-2">Capital</h2>
          <p className="text-violet-600 text-xl">{capital}</p>
          <h2 className="text-lg font-medium text-gray-700 mt-4">Region</h2>
          <p className="text-violet-600 text-xl">{country.region || "N/A"}</p>
          <h2 className="text-lg font-medium text-gray-700 mt-4">Subregion</h2>
          <p className="text-violet-600 text-xl">{country.subregion || "N/A"}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-12">
        <div>
          <h2 className="text-lg font-medium text-gray-700 mb-1">Calling Code</h2>
          <p className="text-violet-600 text-4xl font-bold">{callingCode}</p>
          <button
            type="button"
            onMouseEnter={() => setShowCallingCodeTooltip(true)}
            onMouseLeave={() => setShowCallingCodeTooltip(false)}
            onFocus={() => setShowCallingCodeTooltip(true)}
            onBlur={() => setShowCallingCodeTooltip(false)}
            onClick={() => setShowCallingCodeTooltip((prev) => !prev)}
            className="mt-2 text-sm text-violet-600 underline cursor-pointer inline-block bg-transparent border-0 p-0"
          >
            {callingCodeCountries.length || (callingCode === "N/A" ? 0 : 1)} country
          </button>
          <span className="ml-1 text-sm text-gray-700">with this calling code</span>
          {showCallingCodeTooltip && callingCodeCountries.length > 0 && (
            <ul className="mt-2 text-sm bg-gray-100 rounded-md p-3 shadow-inner space-y-1">
              {callingCodeCountries.map((name, index) => (
                <li key={`${name}-${index}`} className="text-gray-800">
                  {name}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="text-lg font-medium text-gray-700 mb-1">Currency</h2>
          <p className="text-violet-600 text-4xl font-bold">{currency}</p>
          <button
            type="button"
            onMouseEnter={() => setShowCurrencyTooltip(true)}
            onMouseLeave={() => setShowCurrencyTooltip(false)}
            onFocus={() => setShowCurrencyTooltip(true)}
            onBlur={() => setShowCurrencyTooltip(false)}
            onClick={() => setShowCurrencyTooltip((prev) => !prev)}
            className="mt-2 text-sm text-violet-600 underline cursor-pointer inline-block bg-transparent border-0 p-0"
          >
            {currencyCountries.length || (currency === "N/A" ? 0 : 1)} country
          </button>
          <span className="ml-1 text-sm text-gray-700">with this currency</span>
          {showCurrencyTooltip && currencyCountries.length > 0 && (
            <ul className="mt-2 text-sm bg-gray-100 rounded-md p-3 shadow-inner space-y-1">
              {currencyCountries.map((name, index) => (
                <li key={`${name}-${index}`} className="text-gray-800">
                  {name}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default Country;
