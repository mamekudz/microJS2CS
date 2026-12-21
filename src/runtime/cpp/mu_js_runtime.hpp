#pragma once
#include <cmath>
#include <cstdint>
#include <limits>
#include <stdexcept>
#include <string>
#include <vector>

namespace mu_js {
    inline std::int32_t to_int32(double value) {
        if (!std::isfinite(value) || value == 0.0) return 0;
        double integer = std::fmod(std::trunc(value), 4294967296.0);
        if (integer < 0.0) integer += 4294967296.0;
        if (integer >= 2147483648.0) integer -= 4294967296.0;
        return static_cast<std::int32_t>(integer);
    }
    // JavaScript ties go towards positive infinity; preserve negative zero.
    inline double round(double value) {
        if (!std::isfinite(value) || value == 0.0 || std::abs(value) >= 4503599627370496.0) return value;
        if (value >= -0.5 && value < 0.0) return -0.0;
        const double lower = std::floor(value);
        return value - lower < 0.5 ? lower : lower + 1.0;
    }

    template<class Container> std::int32_t length(const Container& value) {
        if (value.size() > static_cast<std::size_t>(std::numeric_limits<std::int32_t>::max())) throw std::length_error("Annotated int length overflow");
        return static_cast<std::int32_t>(value.size());
    }

    template<class T> std::int32_t push(std::vector<T>& value, T item) {
        value.push_back(std::move(item));
        return length(value);
    }

    template<class T> std::int32_t index_of(const std::vector<T>& value, const T& item) {
        for (std::size_t i = 0; i < value.size(); ++i) if (value[i] == item) return static_cast<std::int32_t>(i);
        return -1;
    }
}
