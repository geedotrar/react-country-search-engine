import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router";
import searchIcon from "../assets/svg/mdi_magnify.svg";
import SearchLoader from "../components/SearchLoader";
import { searchCountriesByName } from "../api/countries";

const SEARCH_DEBOUNCE_MS = 250;

function getSearchErrorMessage(err) {
  const status = err?.response?.status ?? err?.status;
  if (status === 503) {
    return "Server API key is not configured.";
  }
  if (status === 429) {
    return "Rate limit reached. Please try again shortly.";
  }
  return "Data not found";
}

const Homepage = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [countries, setCountries] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const trimmedSearch = search.trim();

  useEffect(() => {
    if (!trimmedSearch) {
      return;
    }

    const controller = new AbortController();
    const timerId = setTimeout(() => {
      searchCountriesByName(trimmedSearch, controller.signal)
        .then((countryData) => {
          setCountries(countryData);
          setError(countryData.length === 0 ? "Data not found" : null);
        })
        .catch((err) => {
          if (
            axios.isCancel(err) ||
            err?.name === "CanceledError" ||
            err?.name === "AbortError"
          ) {
            return;
          }
          setCountries([]);
          setError(getSearchErrorMessage(err));
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [trimmedSearch]);

  const handleCountryClick = (countryName) => {
    navigate(`/country/${encodeURIComponent(countryName)}`);
  };

  const handleInputChange = (e) => {
    const nextValue = e.target.value;
    setSearch(nextValue);

    if (!nextValue.trim()) {
      setCountries([]);
      setError(null);
      setLoading(false);
    } else {
      setLoading(true);
      setError(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-white to-gray-100 px-4 py-10">
      <h1 className="text-5xl sm:text-7xl font-bold text-gray-800 text-center mb-12 font-['SF Pro Text'] tracking-tight">
        Country
      </h1>

      <div className="w-full max-w-xl flex items-center border border-gray-300 rounded-xl px-4 py-2 bg-white shadow-sm transition-all focus-within:shadow-md">
        <img src={searchIcon} alt="" aria-hidden="true" className="h-5 w-5 mr-3 opacity-60" />
        <input
          type="text"
          aria-label="Search country name"
          maxLength={100}
          className="flex-grow text-lg text-gray-800 placeholder-gray-400 outline-none font-medium font-['SF Pro Text']"
          placeholder="Type any country name..."
          value={search}
          onChange={handleInputChange}
        />
      </div>

      {trimmedSearch && (
        <div className="w-full max-w-xl mt-3 bg-white rounded-xl shadow-lg border border-gray-200 transition-all overflow-hidden">
          {loading ? (
            <SearchLoader />
          ) : error ? (
            <div className="text-red-500 text-center p-4 text-base font-['SF Pro Text']" role="status">
              {error}
            </div>
          ) : (
            <ul className="text-gray-800 text-base font-['SF Pro Text']">
              {countries.map((country) => (
                <li key={country.cca2}>
                  <button
                    type="button"
                    className="w-full text-left cursor-pointer px-4 py-3 hover:bg-violet-50 transition-all duration-200"
                    onClick={() => handleCountryClick(country.name)}
                  >
                    {country.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default Homepage;
